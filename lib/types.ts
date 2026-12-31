export type Team = "A" | "B";

export interface MatchPlayer {
  name: string;
  team: Team;
  score: number;
  kills?: number | null;
  deaths?: number | null;
  touchdowns?: number | null;
  // Zusatzwerte aus den Xero-Details (optional)
  assists?: number | null;
  damage?: number | null;
  killAssists?: number | null;
  rebounds?: number | null;
  offense?: number | null;
  defense?: number | null;
  playtime?: number | null; // Sekunden
  /** Hat das Match früh verlassen (bei Xero fehlt er in den Daten, wird von Hand ergänzt). Zählt als Spiel, aber ohne Leistungswerte. */
  left?: boolean;
}

export interface Match {
  id: string;
  playedAt: string; // ISO
  /** Geschätzter Beginn (ISO), nur wenn bekannt. playedAt enthält keine echte Uhrzeit. */
  startedAt?: string;
  map?: string | null;
  mode?: string | null; // "TD"
  scoreA: number;
  scoreB: number;
  /** Optional: Sieger laut Quelle (sonst aus dem Spielstand abgeleitet). */
  winner?: Team | null;
  players: MatchPlayer[];
}

export interface Season {
  id: string;
  name: string;
  startsAt: string; // ISO
  endsAt: string | null; // null = laufend
  /** true = ab hier starten alle wieder bei der Start-ELO. */
  reset?: boolean;
}

export interface EloDelta {
  before: number;
  after: number;
  delta: number;
}

export interface ProcessedMatch extends Match {
  winner: Team | null; // null = Unentschieden
  avgEloA: number;
  avgEloB: number;
  winProbA: number; // erwartete Siegchance Team A vor dem Match
  deltas: Record<string, EloDelta>;
}

export interface HistoryPoint {
  matchId: string;
  playedAt: string;
  elo: number;
  delta: number;
  result: "W" | "L" | "D";
}

export interface Relation {
  name: string;
  games: number;
  wins: number;
}

export interface PlayerStats {
  name: string;
  elo: number;
  peakElo: number;
  lowestElo: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  winrate: number; // 0..1
  kills: number;
  deaths: number;
  touchdowns: number;
  totalScore: number;
  avgScore: number;
  kd: number | null;
  streak: number; // +n Siegesserie, -n Niederlagenserie
  bestWinStreak: number;
  worstLoseStreak: number;
  form: ("W" | "L" | "D")[]; // letzte 10, neueste zuletzt
  lastPlayed: string | null;
  mvps: number;
  history: HistoryPoint[];
  teammates: Record<string, Relation>;
  opponents: Record<string, Relation>;
}
