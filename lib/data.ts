import { unstable_cache } from "next/cache";
import { hasDb, loadCrewFromDb, loadMatchesFromDb, loadSeasonsFromDb } from "./db";
import { demoMatches, demoSeasons } from "./demo";
import { processMatches, type EloResult } from "./elo";
import liveStats from "../data/live-stats.json";
import { STATIC_CREW, staticMatches, staticSeasons } from "./sources/static";
import type { Match, Season } from "./types";

export const ALL_TIME = "all";

/** Crew aus Datenbank, sonst aus der Umgebungsvariable CREW (Komma-Liste). Leer = alle Spieler. */
function envCrew() {
  return (process.env.CREW ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

const loadRaw = unstable_cache(
  async (): Promise<{ matches: Match[]; seasons: Season[]; crew: string[]; demo: boolean }> => {
    if (!hasDb()) {
      if (process.env.USE_DEMO === "true") return { matches: demoMatches(), seasons: demoSeasons(), crew: envCrew(), demo: true };
      return { matches: staticMatches(), seasons: staticSeasons(), crew: envCrew().length ? envCrew() : STATIC_CREW, demo: false };
    }
    const [matches, seasons, dbCrew] = await Promise.all([loadMatchesFromDb(), loadSeasonsFromDb(), loadCrewFromDb()]);
    return { matches, seasons, crew: dbCrew.length ? dbCrew : envCrew(), demo: false };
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
function crewFilter(matches: Match[], crew: string[]) {
  if (!crew.length) return matches;
  const set = new Set(crew.map((c) => c.toLowerCase()));
  const share = Math.min(1, Math.max(0, Number(process.env.CREW_MIN_SHARE ?? 1)));
  return matches.filter((m) => {
    const inCrew = m.players.filter((p) => set.has(p.name.toLowerCase())).length;
    return inCrew > 0 && inCrew / m.players.length >= share - 1e-9;
  });
}

export interface Dataset extends EloResult {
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
  const { matches: rawMatches, seasons, crew, demo } = await loadRaw();
  const matches = crewFilter(rawMatches, crew);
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

  const result = processMatches(filtered);
  if (crew.length) {
    // Gäste (bei CREW_MIN_SHARE < 1) zählen fürs Rating mit, tauchen aber nirgends als Spieler auf
    const set = new Set(crew.map((c) => c.toLowerCase()));
    for (const name of [...result.players.keys()]) if (!set.has(name.toLowerCase())) result.players.delete(name);
    for (const p of result.players.values()) {
      for (const k of Object.keys(p.teammates)) if (!set.has(k.toLowerCase())) delete p.teammates[k];
      for (const k of Object.keys(p.opponents)) if (!set.has(k.toLowerCase())) delete p.opponents[k];
    }
  }
  // Zuwachs aus den Xero-Summen (nur Crew-Zeiträume, siehe scripts/sync-matches-api.mjs): gilt für die laufende Saison und Allzeit
  if (!demo && (!season || !season.endsAt)) {
    const extra = (liveStats as { extra?: Record<string, { goals?: number }> }).extra ?? {};
    for (const [name, ex] of Object.entries(extra)) {
      const key = [...result.players.keys()].find((k) => k.toLowerCase() === name.toLowerCase());
      if (key && ex.goals) result.players.get(key)!.touchdowns += ex.goals;
    }
  }
  return { ...result, seasons, season, crew, demo };
}

export function seasonQuery(ds: Dataset) {
  return ds.season ? `season=${ds.season.id}` : `season=${ALL_TIME}`;
}
