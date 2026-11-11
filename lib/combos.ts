import type { ProcessedMatch } from "./types";

export interface Combo {
  key: string;
  players: string[];
  games: number;
  wins: number;
  losses: number;
  draws: number;
  diff: number; // Summe (eigene Punkte − gegnerische Punkte)
}

function subsets(arr: string[], k: number): string[][] {
  const out: string[][] = [];
  const rec = (start: number, cur: string[]) => {
    if (cur.length === k) return void out.push([...cur]);
    for (let i = start; i < arr.length; i++) {
      cur.push(arr[i]);
      rec(i + 1, cur);
      cur.pop();
    }
  };
  rec(0, []);
  return out;
}

/** Alle Kombinationen aus k Spielern, die im selben Team gespielt haben (Duos k=2, Trios k=3, Teams k=4). */
export function buildCombos(matches: ProcessedMatch[], k: number): Combo[] {
  const map = new Map<string, Combo>();
  for (const m of matches) {
    for (const team of ["A", "B"] as const) {
      const names = m.players
        .filter((p) => p.team === team)
        .map((p) => p.name)
        .sort((a, b) => a.localeCompare(b));
      if (names.length < k) continue;
      const mine = team === "A" ? m.scoreA : m.scoreB;
      const theirs = team === "A" ? m.scoreB : m.scoreA;
      for (const sub of subsets(names, k)) {
        const key = sub.join("|");
        let c = map.get(key);
        if (!c) map.set(key, (c = { key, players: sub, games: 0, wins: 0, losses: 0, draws: 0, diff: 0 }));
        c.games++;
        if (m.winner === null) c.draws++;
        else if (m.winner === team) c.wins++;
        else c.losses++;
        c.diff += mine - theirs;
      }
    }
  }
  return [...map.values()];
}
