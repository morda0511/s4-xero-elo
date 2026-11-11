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

const ALIASES: Record<string, string> = { Nebus: "Nebus.", Darkstar: "-Darkstar", BicKD4ckEnergy: "BickD4ckEnergy" };
const canon = (n: string) => ALIASES[n] ?? n;

type StoredMatch = RawMatch & { excludedManually?: boolean; benchedManually?: string[]; winner?: 0 | 1 | null };

/**
 * Welche Matches zählen – genau wie auf der alten Seite:
 * - von Hand ausgenommene Matches zählen nicht,
 * - Spieler mit weniger als 50 % der Spielzeit (und von Hand ausgewechselte) werden nicht gewertet,
 * - danach müssen die Teams gleich groß sein (mindestens 2v2) und es muss einen Sieger geben.
 */
function classify(m: StoredMatch): { players: RawPlayer[]; winner: "A" | "B" } | null {
  if (m.excludedManually) return null;
  const dur = m.durationSec;
  const short = (p: RawPlayer) =>
    Boolean(dur && p.playtime != null && p.playtime < dur * 0.5) || Boolean(m.benchedManually?.includes(p.name));
  const players = m.players.filter((p) => !short(p));
  const a = players.filter((p) => p.team === 0).length;
  const b = players.length - a;
  if (a !== b || a < 2) return null;
  if (m.winner !== 0 && m.winner !== 1) return null;
  return { players, winner: m.winner === 0 ? "A" : "B" };
}

export function staticMatches(): Match[] {
  const list = (raw as unknown as { matches: StoredMatch[] }).matches;
  const out: Match[] = [];
  list.forEach((m, i) => {
    const c = classify(m);
    if (!c) return;
    out.push({
      id: m.id,
      // Datei ist chronologisch; Uhrzeit fehlt teils → Index sorgt für stabile Reihenfolge am selben Tag
      playedAt: new Date(Date.parse(`${m.date}T12:00:00Z`) + i * 1000).toISOString(),
      map: m.map,
      mode: "TD",
      scoreA: m.score[0],
      scoreB: m.score[1],
      winner: c.winner,
      players: c.players.map((p) => ({
        name: canon(p.name),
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
    });
  });
  return out;
}

export function staticSeasons(): Season[] {
  return [
    { id: "s1", name: "Season 1", startsAt: "2025-11-01T00:00:00Z", endsAt: "2026-09-24T23:59:59Z" },
    { id: "s2", name: "Season 2", startsAt: "2026-09-25T00:00:00Z", endsAt: null },
  ];
}

/** Die Stamm-Crew (wie beim Kollegen: 11 Spieler, 9 davon mit genug Matches für die Rangliste). */
/** Keine Gäste: Matches mit Spielern außerhalb der Crew zählen nicht (die alte Seite zählt 2 Matches mit einem Gast, daher 1–2 ELO Unterschied). */
export const STATIC_GUESTS: string[] = [];

export const STATIC_CREW = ["Malena", "Nebus.", "Morda", "ZeroO", "-Darkstar", "BickD4ckEnergy", "Kesny", "Aferdita", "Troniix", "Tess1509", "Anbuu"];
