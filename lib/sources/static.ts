import raw from "../../data/site-matches.json";
import type { Match, Season } from "../types";

/**
 * Vorhandene Matchdaten (aus der alten Statistik-Seite übernommen):
 * data/site-matches.json → 479 Matches, Nov 2025 – Nov 2026.
 * Dient als Start-Datensatz, solange keine Datenbank angeschlossen ist.
 */
interface RawPlayer {
  name: string; team: 0 | 1; playtime: number | null; goals: number; assists: number; damage: number; score: number;
  kills?: number; deaths?: number; killAssists?: number; rebounds?: number; offense?: number; defense?: number;
}
interface RawMatch {
  id: string; source: string; date: string; map: string | null; durationSec: number | null;
  score: [number, number]; players: RawPlayer[]; seenAt?: string;
}

/** Nur faire Matches: gleich große Teams, mindestens 2v2 (wie die alte Seite). */
function isFair(m: RawMatch) {
  // Spieler mit weniger als 50 % Spielzeit zählen nicht mit
  const active = m.players.filter((p) => p.playtime == null || !m.durationSec || p.playtime >= m.durationSec * 0.5);
  const a = active.filter((p) => p.team === 0).length;
  const b = active.length - a;
  return a === b && a >= 2;
}

export function staticMatches(): Match[] {
  const list = (raw as unknown as { matches: (RawMatch & { excludedManually?: boolean })[] }).matches;
  return list.map((m, i) => ({ m, i })).filter(({ m }) => !m.excludedManually && isFair(m)).map(({ m, i }) => ({
    id: m.id,
    // Datei ist chronologisch; Uhrzeit fehlt teils → Index sorgt für stabile Reihenfolge am selben Tag
    playedAt: new Date(Date.parse(`${m.date}T12:00:00Z`) + i * 1000).toISOString(),
    map: m.map,
    mode: "TD",
    scoreA: m.score[0],
    scoreB: m.score[1],
    players: m.players.map((p) => ({
      name: p.name,
      team: p.team === 0 ? ("A" as const) : ("B" as const),
      score: p.score ?? 0,
      kills: p.kills ?? null,
      deaths: p.deaths ?? null,
      touchdowns: p.goals ?? null,
      assists: p.assists ?? null,
      damage: p.damage ?? null,
      killAssists: p.killAssists ?? null,
      rebounds: p.rebounds ?? null,
      offense: p.offense ?? null,
      defense: p.defense ?? null,
      playtime: p.playtime,
    })),
  }));
}

export function staticSeasons(): Season[] {
  return [
    { id: "s1", name: "Season 1", startsAt: "2025-11-01T00:00:00Z", endsAt: "2026-09-24T23:59:59Z" },
    { id: "s2", name: "Season 2", startsAt: "2026-09-25T00:00:00Z", endsAt: null },
  ];
}

/** Die Stamm-Crew (wie beim Kollegen: 11 Spieler, 9 davon mit genug Matches für die Rangliste). */
export const STATIC_CREW = ["Malena", "Nebus.", "Morda", "ZeroO", "-Darkstar", "BickD4ckEnergy", "Kesny", "Aferdita", "Troniix", "Tess1509", "Anbuu"];
