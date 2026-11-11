import { expected } from "./elo";

export interface BalancerPlayer {
  name: string;
  elo: number;
}

export interface Split {
  teamA: BalancerPlayer[];
  teamB: BalancerPlayer[];
  avgA: number;
  avgB: number;
  diff: number;
  winProbA: number;
}

const avg = (xs: BalancerPlayer[]) => xs.reduce((s, p) => s + p.elo, 0) / xs.length;

/**
 * Findet die fairsten Team-Aufteilungen (gleich große Teams, ±1 bei ungerader Anzahl).
 * Exakte Suche über alle Kombinationen – bei 16 Spielern sind das nur 6.435 Varianten.
 * `together`/`apart`: Paare, die zusammen bzw. getrennt spielen sollen.
 */
export function balanceTeams(
  players: BalancerPlayer[],
  opts: { top?: number; together?: [string, string][]; apart?: [string, string][] } = {},
): Split[] {
  const n = players.length;
  if (n < 2) return [];
  if (n > 20) throw new Error("Maximal 20 Spieler");
  const sizeA = Math.floor(n / 2);
  const results: Split[] = [];
  const idx = new Map(players.map((p, i) => [p.name, i]));

  const ok = (mask: number) => {
    const inA = (name: string) => ((mask >> idx.get(name)!) & 1) === 1;
    for (const [a, b] of opts.together ?? []) if (idx.has(a) && idx.has(b) && inA(a) !== inA(b)) return false;
    for (const [a, b] of opts.apart ?? []) if (idx.has(a) && idx.has(b) && inA(a) === inA(b)) return false;
    return true;
  };

  const seen = new Set<string>();
  // Spieler 0 immer in Team A → keine gespiegelten Duplikate (bei gerader Anzahl)
  const rec = (start: number, mask: number, count: number) => {
    if (count === sizeA) {
      if (!ok(mask)) return;
      const a: BalancerPlayer[] = [];
      const b: BalancerPlayer[] = [];
      players.forEach((p, i) => ((mask >> i) & 1 ? a : b).push(p));
      const key = [a.map((p) => p.name).sort().join(","), b.map((p) => p.name).sort().join(",")].sort().join("|");
      if (seen.has(key)) return;
      seen.add(key);
      const avgA = avg(a);
      const avgB = avg(b);
      results.push({ teamA: a, teamB: b, avgA, avgB, diff: Math.abs(avgA - avgB), winProbA: expected(avgA, avgB) });
      return;
    }
    for (let i = start; i < n; i++) rec(i + 1, mask | (1 << i), count + 1);
  };
  if (n % 2 === 0) rec(1, 1, 1);
  else rec(0, 0, 0);

  results.sort((x, y) => x.diff - y.diff);
  return results.slice(0, opts.top ?? 3);
}
