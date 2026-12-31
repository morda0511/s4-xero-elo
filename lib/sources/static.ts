import crewFile from "../../data/crew.json";
import excludedFile from "../../data/excluded.json";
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
  left?: boolean;
}
interface RawMatch {
  id: string; source: string; date: string; map: string | null; durationSec: number | null;
  score: [number, number]; players: RawPlayer[]; seenAt?: string;
}

const ALIASES: Record<string, string> = { Nebus: "Nebus.", Darkstar: "-Darkstar", BicKD4ckEnergy: "BickD4ckEnergy" };
const canon = (n: string) => ALIASES[n] ?? n;

type StoredMatch = RawMatch & { excludedManually?: boolean; benchedManually?: string[]; leavers?: string[]; winner?: 0 | 1 | null };

/**
 * Welche Matches zählen – genau wie auf der alten Seite:
 * - von Hand ausgenommene Matches zählen nicht,
 * - Spieler mit weniger als 50 % der Spielzeit (und von Hand ausgewechselte) werden nicht gewertet,
 * - danach müssen die Teams gleich groß sein (mindestens 2v2) und es muss einen Sieger geben.
 * - Ausnahme: Spieler, die ein Match früh verlassen haben, fehlen bei Xero komplett. Sie werden in `leavers` eingetragen und
 *   hier wieder ins kleinere Team gesetzt (Markierung `left`): das Match zählt, er bekommt die Niederlage/den Sieg, aber keine Leistungswerte.
 */
function classify(m: StoredMatch): { players: RawPlayer[]; winner: "A" | "B" } | null {
  if (m.excludedManually) return null;
  const dur = m.durationSec;
  const short = (p: RawPlayer) =>
    Boolean(dur && p.playtime != null && p.playtime < dur * 0.5) || Boolean(m.benchedManually?.includes(p.name));
  const players = m.players.filter((p) => !short(p));
  for (const name of m.leavers ?? []) {
    if (players.some((p) => canon(p.name) === canon(name))) continue;
    const a0 = players.filter((p) => p.team === 0).length;
    const team: 0 | 1 = a0 <= players.length - a0 ? 0 : 1;
    players.push({ name, team, playtime: null, goals: 0, assists: 0, damage: 0, score: 0, left: true });
  }
  const a = players.filter((p) => p.team === 0).length;
  const b = players.length - a;
  if (a !== b || a < 2) return null;
  if (m.winner !== 0 && m.winner !== 1) return null;
  return { players, winner: m.winner === 0 ? "A" : "B" };
}

/**
 * Die Xero-API liefert manchmal dasselbe Match zweimal mit verschiedener ID (gleicher Spielstand, gleiche Dauer,
 * gleiche Werte bei allen Spielern). Solche Doppelungen werden beim Laden aussortiert.
 */
const fingerprint = (m: StoredMatch) =>
  JSON.stringify([
    m.score,
    m.durationSec,
    m.players.map((p) => [canon(p.name), p.kills ?? null, p.deaths ?? null, p.score ?? null]).sort((x, y) => String(x[0]).localeCompare(String(y[0]))),
  ]);

/**
 * Kills wie im Spiel: Xero liefert unter `kills` nur normale Kills. Offense-Kills (Kill, während man selbst oder
 * ein Mitspieler daneben den Fumbi hat) und Defense-Kills (Fumbi-Träger oder Spieler daneben getötet) stehen
 * getrennt in `offense`/`defense`. Das Spiel zählt alle drei als Kills – hier genauso.
 */
const totalKills = (p: RawPlayer) => (p.kills == null ? null : p.kills + (p.offense ?? 0) + (p.defense ?? 0));

/** `excluded` = Match-IDs, die im Admin-Bereich entfernt wurden (data/excluded.json), z. B. Challenge-Runden. */
export function staticMatches(excluded: ReadonlySet<string> = new Set(excludedFile.excluded as string[])): Match[] {
  const starts = startTimes();
  const list = (raw as unknown as { matches: StoredMatch[] }).matches;
  const out: Match[] = [];
  const seen = new Set<string>();
  list.forEach((m, i) => {
    if (m.durationSec && m.players.some((p) => p.kills != null)) {
      const fp = fingerprint(m);
      if (seen.has(fp)) return;
      seen.add(fp);
    }
    if (excluded.has(m.id)) return;
    const c = classify(m);
    if (!c) return;
    out.push({
      id: m.id,
      // Datei ist chronologisch; Uhrzeit fehlt teils → Index sorgt für stabile Reihenfolge am selben Tag
      playedAt: new Date(Date.parse(`${m.date}T12:00:00Z`) + i * 1000).toISOString(),
      startedAt: starts.get(m.id),
      map: m.map,
      mode: "TD",
      scoreA: m.score[0],
      scoreB: m.score[1],
      winner: c.winner,
      players: c.players.map((p) => p.left ? ({
        name: canon(p.name),
        team: p.team === 0 ? ("A" as const) : ("B" as const),
        score: 0,
        left: true,
      }) : ({
        name: canon(p.name),
        team: p.team === 0 ? ("A" as const) : ("B" as const),
        score: p.score ?? 0,
        kills: totalKills(p),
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

/**
 * Geschätzter Beginn pro Match. Xero liefert keine Uhrzeit: gerechnet wird
 * "Sync hat das Match zuerst gesehen" minus Spieldauer, auf 5 Minuten gerundet.
 * Erst ab Dezember 2026 (seitdem läuft der Sync zuverlässig alle 5 Minuten). Kamen mehr als
 * zwei Matches auf einmal rein (Nachtrag), ist die Zeit unbekannt.
 */
function startTimes(): Map<string, string> {
  const list = (raw as unknown as { matches: StoredMatch[] }).matches;
  const batches = new Map<string, StoredMatch[]>();
  for (const m of list) {
    if (!m.seenAt || m.seenAt < "2026-12-01" || !m.durationSec) continue;
    const key = m.seenAt.slice(0, 16);
    batches.set(key, [...(batches.get(key) ?? []), m]);
  }
  const step = 5 * 60_000;
  const out = new Map<string, string>();
  for (const batch of batches.values()) {
    if (batch.length > 2) continue;
    // Im Schnitt vergehen gut 2 Minuten, bis der Sync ein beendetes Match sieht.
    let end = Date.parse(batch[0].seenAt!) - 2 * 60_000;
    for (const m of [...batch].reverse()) {
      end -= m.durationSec! * 1000;
      out.set(m.id, new Date(Math.round(end / step) * step).toISOString());
    }
  }
  return out;
}

export function staticSeasons(): Season[] {
  return [
    { id: "s1", name: "Season 1", startsAt: "2025-11-01T00:00:00Z", endsAt: "2026-09-24T23:59:59Z" },
    { id: "s2", name: "Season 2", startsAt: "2026-09-25T00:00:00Z", endsAt: "2026-12-31T23:59:59Z" },
    { id: "s3", name: "Season 3", startsAt: "2027-01-01T00:00:00Z", endsAt: null, reset: true },
  ];
}

/** Die Stamm-Crew (wie beim Kollegen: 11 Spieler, 9 davon mit genug Matches für die Rangliste). */
/** Keine Gäste: Matches mit Spielern außerhalb der Crew zählen nicht (die alte Seite zählt 2 Matches mit einem Gast, daher 1–2 ELO Unterschied). */
export const STATIC_GUESTS: string[] = [];

export const STATIC_CREW: string[] = crewFile.crew;
