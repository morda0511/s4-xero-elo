import { unstable_cache } from "next/cache";
import { hasDb, loadCrewFromDb, loadMatchesFromDb, loadSeasonsFromDb } from "./db";
import { demoMatches, demoSeasons } from "./demo";
import { ELO_CONFIG } from "./config";
import { emptyStats, processMatches, type EloResult } from "./elo";
import { listExcluded } from "./excludeStore";
import { roleStats, type RoleStats } from "./roles";
import { STATIC_CREW, STATIC_GUESTS, staticMatches, staticSeasons } from "./sources/static";
import type { Match, Season } from "./types";

export const ALL_TIME = "all";

/** Crew aus Datenbank, sonst aus der Umgebungsvariable CREW (Komma-Liste). Leer = alle Spieler. */
function envCrew() {
  return (process.env.CREW ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

const loadRaw = unstable_cache(
  async (): Promise<{ matches: Match[]; seasons: Season[]; crew: string[]; guests: string[]; demo: boolean }> => {
    if (!hasDb()) {
      if (process.env.USE_DEMO === "true") return { matches: demoMatches(), seasons: demoSeasons(), crew: envCrew(), guests: [], demo: true };
      // Entfernte Matches direkt frisch holen, damit eine Admin-Änderung sofort wirkt (nicht erst nach dem Neubau).
      // Klappt das nicht, gilt die Liste vom letzten Neubau.
      const excluded = await listExcluded().then((ids) => new Set(ids)).catch(() => undefined);
      return { matches: staticMatches(excluded), seasons: staticSeasons(), crew: envCrew().length ? envCrew() : STATIC_CREW, guests: STATIC_GUESTS, demo: false };
    }
    const [matches, seasons, dbCrew] = await Promise.all([loadMatchesFromDb(), loadSeasonsFromDb(), loadCrewFromDb()]);
    return { matches, seasons, crew: dbCrew.length ? dbCrew : envCrew(), guests: [], demo: false };
  },
  ["s4-raw-data"],
  { revalidate: 120, tags: ["matches"] },
);

/**
 * Welche Matches zählen, wenn eine Crew gesetzt ist?
 * CREW_MIN_SHARE = Anteil der Spieler im Match, die zur Crew gehören müssen.
 *   1   (Standard) = nur reine Crew-Matches
 *   0.75           = z. B. 6 von 8 Spielern aus der Crew
 * Spieler außerhalb der Crew werden nie in Ranglisten angezeigt.
 */
export function crewFilter(matches: Match[], crew: string[], guests: string[] = []) {
  if (!crew.length) return matches;
  // Bekannte Gäste (aus den alten Daten) zählen wie Crew-Mitglieder für die Frage, ob ein Match gewertet wird
  const set = new Set([...crew, ...guests].map((c) => c.toLowerCase()));
  const share = Math.min(1, Math.max(0, Number(process.env.CREW_MIN_SHARE ?? 1)));
  return matches.filter((m) => {
    const inCrew = m.players.filter((p) => set.has(p.name.toLowerCase())).length;
    return inCrew > 0 && inCrew / m.players.length >= share - 1e-9;
  });
}

export interface Dataset extends EloResult {
  roles: Map<string, RoleStats>; // Spielstil-Rollen (Runner, Fragger …)
  seasons: Season[];
  season: Season | null; // null = Allzeit
  crew: string[];
  demo: boolean;
}

/** Default: laufende Saison, sonst Allzeit. */
export function currentSeason(seasons: Season[]): Season | null {
  const now = Date.now();
  return (
    seasons.find((s) => new Date(s.startsAt).getTime() <= now && (!s.endsAt || new Date(s.endsAt).getTime() >= now)) ??
    null
  );
}

export async function getDataset(seasonParam?: string | null): Promise<Dataset> {
  const { matches: rawMatches, seasons: allSeasons, crew, guests, demo } = await loadRaw();
  // Seasons, die noch nicht angefangen haben, bleiben unsichtbar.
  const seasons = allSeasons.filter((s) => new Date(s.startsAt).getTime() <= Date.now());
  const matches = crewFilter(rawMatches, crew, guests);
  let season: Season | null;
  if (seasonParam === ALL_TIME) season = null;
  else if (seasonParam) season = seasons.find((s) => s.id === seasonParam) ?? currentSeason(seasons);
  else season = currentSeason(seasons);

  const filtered = season
    ? matches.filter((m) => {
        const t = new Date(m.playedAt).getTime();
        return t >= new Date(season!.startsAt).getTime() && (!season!.endsAt || t <= new Date(season!.endsAt).getTime());
      })
    : matches;

  // Die ELO läuft über die Seasons durch (seit dem letzten Reset): frühere Matches bestimmen nur die Start-ELO.
  // Die Allzeit-Wertung läuft immer ohne Reset.
  let warmup: Match[] = [];
  if (season) {
    const to = new Date(season.startsAt).getTime();
    const from = Math.max(0, ...seasons.filter((s) => s.reset && new Date(s.startsAt).getTime() <= to).map((s) => new Date(s.startsAt).getTime()));
    warmup = matches.filter((m) => {
      const t = new Date(m.playedAt).getTime();
      return t >= from && t < to;
    });
  }
  const result = processMatches(filtered, ELO_CONFIG, warmup);
  // In einer Reset-Season wird nur die ELO zurückgesetzt: Winrate, K/D, Matches usw. laufen weiter.
  let shown = filtered;
  if (season?.reset) {
    const end = season.endsAt ? new Date(season.endsAt).getTime() : Infinity;
    shown = matches.filter((m) => new Date(m.playedAt).getTime() <= end);
    const career = processMatches(shown, ELO_CONFIG);
    const names = new Map([...crew, ...career.players.keys()].map((n) => [n.toLowerCase(), n]));
    const start = ELO_CONFIG.startElo;
    const seasonPlayers = new Map([...result.players].map(([n, p]) => [n.toLowerCase(), p]));
    result.players = new Map(
      [...names.values()].map((name) => {
        const stats = career.players.get(name) ?? emptyStats(name, start);
        const now = seasonPlayers.get(name.toLowerCase()) ?? emptyStats(name, start);
        return [name, { ...stats, elo: now.elo, peakElo: now.peakElo, lowestElo: now.lowestElo, history: now.history }];
      }),
    );
    // Matches dieser Season zeigen die neue ELO, ältere die ELO von damals.
    const fresh = new Map(result.matches.map((m) => [m.id, m]));
    result.matches = career.matches.map((m) => fresh.get(m.id) ?? m);
  }
  if (crew.length) {
    // Gäste (bei CREW_MIN_SHARE < 1) zählen fürs Rating mit, tauchen aber nirgends als Spieler auf
    const set = new Set(crew.map((c) => c.toLowerCase()));
    for (const name of [...result.players.keys()]) if (!set.has(name.toLowerCase())) result.players.delete(name);
    for (const p of result.players.values()) {
      for (const k of Object.keys(p.teammates)) if (!set.has(k.toLowerCase())) delete p.teammates[k];
      for (const k of Object.keys(p.opponents)) if (!set.has(k.toLowerCase())) delete p.opponents[k];
    }
  }
  const roles = roleStats(shown);
  return { ...result, roles, seasons, season, crew, demo };
}

export function seasonQuery(ds: Dataset) {
  return ds.season ? `season=${ds.season.id}` : `season=${ALL_TIME}`;
}
