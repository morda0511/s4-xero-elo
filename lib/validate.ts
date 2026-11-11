import type { Match, MatchPlayer } from "./types";

/** Prüft und normalisiert eingehende Matches (Import-API, Skripte, Xero-Sync). */
export function parseMatches(input: unknown): { matches: Match[]; errors: string[] } {
  const arr = Array.isArray(input) ? input : (input as { matches?: unknown })?.matches;
  if (!Array.isArray(arr)) return { matches: [], errors: ["Erwartet: { matches: [...] } oder ein Array"] };
  const matches: Match[] = [];
  const errors: string[] = [];
  const int = (v: unknown) => (v === null || v === undefined || v === "" ? null : Math.round(Number(v)));

  arr.forEach((raw: any, i) => {
    const where = `matches[${i}]`;
    if (!raw || typeof raw !== "object") return errors.push(`${where}: kein Objekt`);
    const id = String(raw.id ?? "").trim();
    const playedAt = new Date(raw.playedAt ?? raw.played_at);
    const scoreA = int(raw.scoreA ?? raw.score_a);
    const scoreB = int(raw.scoreB ?? raw.score_b);
    if (!id) return errors.push(`${where}: id fehlt`);
    if (isNaN(playedAt.getTime())) return errors.push(`${where}: playedAt ungültig`);
    if (scoreA === null || scoreB === null || isNaN(scoreA) || isNaN(scoreB)) return errors.push(`${where}: scoreA/scoreB fehlen`);
    if (!Array.isArray(raw.players)) return errors.push(`${where}: players fehlt`);

    const players: MatchPlayer[] = [];
    const seen = new Set<string>();
    for (const p of raw.players) {
      const name = String(p?.name ?? "").trim();
      const team = String(p?.team ?? "").toUpperCase();
      if (!name || (team !== "A" && team !== "B") || seen.has(name)) continue;
      seen.add(name);
      players.push({
        name,
        team: team as "A" | "B",
        score: int(p.score) ?? 0,
        kills: int(p.kills),
        deaths: int(p.deaths),
        touchdowns: int(p.touchdowns ?? p.td),
      });
    }
    if (!players.some((p) => p.team === "A") || !players.some((p) => p.team === "B"))
      return errors.push(`${where}: beide Teams brauchen mindestens einen Spieler`);

    matches.push({
      id,
      playedAt: playedAt.toISOString(),
      map: raw.map ? String(raw.map) : null,
      mode: raw.mode ? String(raw.mode) : "TD",
      scoreA,
      scoreB,
      players,
    });
  });
  return { matches, errors };
}
