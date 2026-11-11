import { dayKey, dayLabel } from "./format";
import type { ProcessedMatch } from "./types";

export interface EveningPlayer {
  name: string;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  delta: number; // ELO-Änderung an diesem Abend
  kills: number;
  deaths: number;
  mvps: number;
}

export interface Evening {
  key: string; // yyyy-mm-dd
  label: string;
  matches: ProcessedMatch[];
  players: EveningPlayer[]; // beste zuerst
  best: EveningPlayer | null; // Spieler des Abends
}

/** Wer an einem Abend am wenigsten gespielt haben muss, um "Spieler des Abends" werden zu können. */
export const MIN_GAMES_FOR_BEST = 3;

/**
 * Ein Spielabend = alle Matches eines Kalendertags.
 * Spieler des Abends = größte ELO-Änderung an diesem Abend (bei Gleichstand: mehr Siege).
 */
export function buildEvenings(matches: ProcessedMatch[]): Evening[] {
  const byDay = new Map<string, ProcessedMatch[]>();
  for (const m of matches) {
    const k = dayKey(m.playedAt);
    const list = byDay.get(k);
    if (list) list.push(m);
    else byDay.set(k, [m]);
  }

  const out: Evening[] = [];
  for (const [key, ms] of byDay) {
    const pl = new Map<string, EveningPlayer>();
    for (const m of ms) {
      const top = Math.max(...m.players.map((p) => p.score ?? 0));
      for (const p of m.players) {
        const d = m.deltas[p.name];
        if (!d) continue;
        let e = pl.get(p.name);
        if (!e) pl.set(p.name, (e = { name: p.name, games: 0, wins: 0, losses: 0, draws: 0, delta: 0, kills: 0, deaths: 0, mvps: 0 }));
        e.games++;
        if (m.winner === null) e.draws++;
        else if (m.winner === p.team) e.wins++;
        else e.losses++;
        e.delta += d.delta;
        e.kills += p.kills ?? 0;
        e.deaths += p.deaths ?? 0;
        if (top > 0 && (p.score ?? 0) === top) e.mvps++;
      }
    }
    const players = [...pl.values()].sort((a, b) => b.delta - a.delta || b.wins - a.wins || b.games - a.games);
    const eligible = players.filter((p) => p.games >= MIN_GAMES_FOR_BEST);
    out.push({ key, label: dayLabel(ms[0].playedAt), matches: ms, players, best: (eligible.length ? eligible : players)[0] ?? null });
  }
  return out.sort((a, b) => b.key.localeCompare(a.key));
}

export interface EveningRanking {
  name: string;
  evenings: number; // Abende gespielt
  won: number; // Abende als Spieler des Abends
  totalDelta: number;
}

/** Hall of Fame: wer war am häufigsten Spieler des Abends. */
export function eveningRanking(evenings: Evening[]): EveningRanking[] {
  const m = new Map<string, EveningRanking>();
  for (const ev of evenings) {
    for (const p of ev.players) {
      let r = m.get(p.name);
      if (!r) m.set(p.name, (r = { name: p.name, evenings: 0, won: 0, totalDelta: 0 }));
      r.evenings++;
      r.totalDelta += p.delta;
      if (ev.best?.name === p.name) r.won++;
    }
  }
  return [...m.values()].sort((a, b) => b.won - a.won || b.totalDelta - a.totalDelta);
}
