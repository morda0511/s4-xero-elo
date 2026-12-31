import { ELO_CONFIG } from "./config";
import type { Match, PlayerStats, ProcessedMatch, Team } from "./types";

export function expected(eloA: number, eloB: number): number {
  return 1 / (1 + Math.pow(10, (eloB - eloA) / 400));
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function emptyStats(name: string, start: number): PlayerStats {
  return {
    name,
    elo: start,
    peakElo: start,
    lowestElo: start,
    games: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    winrate: 0,
    kills: 0,
    deaths: 0,
    touchdowns: 0,
    totalScore: 0,
    avgScore: 0,
    kd: null,
    streak: 0,
    bestWinStreak: 0,
    worstLoseStreak: 0,
    form: [],
    lastPlayed: null,
    mvps: 0,
    history: [],
    teammates: {},
    opponents: {},
  };
}

export interface EloResult {
  players: Map<string, PlayerStats>;
  matches: ProcessedMatch[]; // chronologisch
}

/**
 * Berechnet ELO + alle Statistiken deterministisch aus der Match-Liste.
 * Weil alles aus den Rohdaten neu gerechnet wird, können Formel,
 * Saisons und Korrekturen jederzeit geändert werden, ohne Daten zu migrieren.
 */
export function processMatches(input: Match[], cfg = ELO_CONFIG, warmup: Match[] = []): EloResult {
  const matches = [...input].sort(
    (a, b) => new Date(a.playedAt).getTime() - new Date(b.playedAt).getTime() || a.id.localeCompare(b.id),
  );
  const players = new Map<string, PlayerStats>();
  // Die ELO läuft über die Seasons durch: frühere Matches (Vorlauf) bestimmen nur den Startwert, zählen aber nicht in die Statistik.
  const startRating = new Map<string, number>();
  if (warmup.length) for (const [n, p] of processMatches(warmup, cfg).players) startRating.set(n, p.elo);
  const get = (n: string) => {
    let p = players.get(n);
    if (!p) players.set(n, (p = emptyStats(n, startRating.get(n) ?? cfg.startElo)));
    return p;
  };
  const out: ProcessedMatch[] = [];
  const leftGames = new Map<string, number>(); // Matches, die früh verlassen wurden: zählen nicht in den Punkte-Schnitt

  for (const m of matches) {
    const teamA = m.players.filter((p) => p.team === "A");
    const teamB = m.players.filter((p) => p.team === "B");
    if (!teamA.length || !teamB.length) continue;

    const avgA = avg(teamA.map((p) => get(p.name).elo));
    const avgB = avg(teamB.map((p) => get(p.name).elo));
    const eA = expected(avgA, avgB);
    const winner: Team | null = m.winner !== undefined ? m.winner : m.scoreA > m.scoreB ? "A" : m.scoreB > m.scoreA ? "B" : null;
    // MVP = höchster Score im Match
    const top = Math.max(...m.players.map((p) => p.score ?? 0));
    const deltas: ProcessedMatch["deltas"] = {};

    for (const mp of m.players) {
      const st = get(mp.name);
      const mine = mp.team === "A" ? teamA : teamB;
      const theirs = mp.team === "A" ? teamB : teamA;
      // Wie auf der alten Seite: Jeder Spieler wird mit seiner eigenen ELO gegen den Schnitt des Gegner-Teams gewertet.
      const opp = mp.team === "A" ? avgB : avgA;
      const exp = expected(st.elo, opp);
      const actual = winner === null ? 0.5 : winner === mp.team ? 1 : 0;
      const delta = Math.round(cfg.k * (actual - exp));
      const before = st.elo;
      st.elo = before + delta;
      deltas[mp.name] = { before, after: st.elo, delta };

      // Basis-Stats
      const res: "W" | "L" | "D" = actual === 1 ? "W" : actual === 0 ? "L" : "D";
      st.games++;
      if (mp.left) leftGames.set(mp.name, (leftGames.get(mp.name) ?? 0) + 1);
      if (res === "W") st.wins++;
      else if (res === "L") st.losses++;
      else st.draws++;
      st.kills += mp.kills ?? 0;
      st.deaths += mp.deaths ?? 0;
      st.touchdowns += mp.touchdowns ?? 0;
      st.totalScore += mp.score ?? 0;
      st.peakElo = Math.max(st.peakElo, st.elo);
      st.lowestElo = Math.min(st.lowestElo, st.elo);
      st.lastPlayed = m.playedAt;
      if (top > 0 && (mp.score ?? 0) === top) st.mvps++;

      // Serien
      if (res === "W") st.streak = st.streak > 0 ? st.streak + 1 : 1;
      else if (res === "L") st.streak = st.streak < 0 ? st.streak - 1 : -1;
      else st.streak = 0;
      st.bestWinStreak = Math.max(st.bestWinStreak, st.streak);
      st.worstLoseStreak = Math.min(st.worstLoseStreak, st.streak);
      st.form = [...st.form, res].slice(-10);

      st.history.push({ matchId: m.id, playedAt: m.playedAt, elo: st.elo, delta, result: res });

      // Beziehungen
      for (const o of mine) {
        if (o.name === mp.name) continue;
        const r = (st.teammates[o.name] ??= { name: o.name, games: 0, wins: 0 });
        r.games++;
        if (res === "W") r.wins++;
      }
      for (const o of theirs) {
        const r = (st.opponents[o.name] ??= { name: o.name, games: 0, wins: 0 });
        r.games++;
        if (res === "W") r.wins++;
      }
    }

    out.push({ ...m, winner, avgEloA: Math.round(avgA), avgEloB: Math.round(avgB), winProbA: eA, deltas });
  }

  for (const p of players.values()) {
    p.winrate = p.games ? p.wins / p.games : 0;
    const scored = p.games - (leftGames.get(p.name) ?? 0);
    p.avgScore = scored > 0 ? p.totalScore / scored : 0;
    p.kd = p.deaths > 0 ? p.kills / p.deaths : p.kills > 0 ? p.kills : null;
  }
  return { players, matches: out };
}

/** Bester Mitspieler / Angstgegner – mit Mindestanzahl gemeinsamer Matches. */
export function bestTeammate(p: PlayerStats, min = 3) {
  return Object.values(p.teammates)
    .filter((r) => r.games >= min)
    .sort((a, b) => b.wins / b.games - a.wins / a.games || b.games - a.games)[0];
}
export function nemesis(p: PlayerStats, min = 3) {
  return Object.values(p.opponents)
    .filter((r) => r.games >= min)
    .sort((a, b) => a.wins / a.games - b.wins / b.games || b.games - a.games)[0];
}
export function favoriteVictim(p: PlayerStats, min = 3) {
  return Object.values(p.opponents)
    .filter((r) => r.games >= min)
    .sort((a, b) => b.wins / b.games - a.wins / a.games || b.games - a.games)[0];
}
