import type { Match, MatchPlayer } from "./types";

/**
 * Rollen wie auf der alten Seite: Sie beschreiben den SPIELSTIL, nicht den Skill.
 * Berechnet aus den Xero-Details (Offense, Defense, Rebounds, Touchdowns, Kills …), jeweils relativ zum
 * Schnitt des eigenen Teams im selben Match. So sind 2v2 und 4v4 vergleichbar (1,0 = genau Teamschnitt).
 */
export type Role = "Runner" | "Verteidiger" | "Bodyguard" | "Fragger" | "Allrounder" | "Slipper";

export const ROLES: Role[] = ["Runner", "Verteidiger", "Bodyguard", "Fragger", "Allrounder"];

export const ROLE_INFO: Record<Role, string> = {
  Runner: "Trägt den Fumbi ins Ziel. Holt sich die Bälle zurück und macht die meisten Touchdowns im Team.",
  Verteidiger: "Die Mauer vor dem eigenen Tor. Stoppt Angriffe, bevor sie gefährlich werden.",
  Bodyguard: "Der Beschützer vom Fumbi-Träger. Räumt Gegner weg und macht den Weg frei.",
  Fragger: "Geht auf Kills. Räumt Gegner ab und holt mehr Kills und Assists als der Rest vom Team.",
  Allrounder: "Flexibel und vielseitig. Übernimmt je nach Situation jede Aufgabe im Team, ohne sich auf eine festzulegen.",
  Slipper: "Fun-Rolle. Rutscht lässig durchs Match, wie auf Hausschuhen.",
};

export const ROLE_COLOR: Record<Role, string> = {
  Runner: "#4fd2ff",
  Verteidiger: "#3ee6b0",
  Bodyguard: "#b06bff",
  Fragger: "#ff5d73",
  Allrounder: "#f5c542",
  Slipper: "#ff8ad1",
};

/** Fun-Rollen: ersetzen bei diesen Spielern (klein geschrieben) die berechnete Rolle. */
const FUN_ROLES: Record<string, Role> = { kesny: "Slipper" };

/** Unter so vielen Matches mit Xero-Details wird keine Rolle vergeben. */
export const MIN_ROLE_GAMES = 5;
/** Ab diesem Vielfachen des Teamschnitts gilt ein Bereich als Schwerpunkt. */
const ROLE_THRESHOLD = 1.1;

type Metric = "offense" | "defense" | "rebounds" | "goals" | "kills" | "killAssists";
const METRICS: Metric[] = ["offense", "defense", "rebounds", "goals", "kills", "killAssists"];

export interface RoleStats {
  name: string;
  /** Matches mit Xero-Details */
  games: number;
  /** Vielfaches des Teamschnitts (1,0 = Durchschnitt des eigenen Teams) */
  index: Record<Metric, number>;
  role: Role | null;
}

/** `kills` enthält Offense- und Defense-Kills (siehe lib/sources/static.ts). Für die Rolle "Fragger" zählen nur die normalen Kills. */
const value = (p: MatchPlayer, m: Metric): number => {
  if (m === "goals") return p.touchdowns ?? 0;
  if (m === "kills") return Math.max(0, (p.kills ?? 0) - (p.offense ?? 0) - (p.defense ?? 0));
  return p[m] ?? 0;
};

export function roleOf(index: Record<Metric, number>): Role {
  const candidates: [Role, number][] = [
    ["Runner", (index.rebounds + index.goals) / 2],
    ["Verteidiger", index.defense],
    ["Bodyguard", index.offense],
    ["Fragger", (index.kills + index.killAssists) / 2],
  ];
  const [role, strength] = candidates.reduce((best, c) => (c[1] > best[1] ? c : best));
  return strength >= ROLE_THRESHOLD ? role : "Allrounder";
}

/** Rollen aller Spieler aus einer Liste von Matches (nur Matches, in denen alle Spieler Xero-Details haben). */
export function roleStats(matches: Match[]): Map<string, RoleStats> {
  const zero = () => Object.fromEntries(METRICS.map((m) => [m, 0])) as Record<Metric, number>;
  const totals = new Map<string, { games: number; own: Record<Metric, number>; team: Record<Metric, number> }>();

  for (const match of matches) {
    const active = match.players.filter((p) => !p.left); // wer früh gegangen ist, hat keine Werte
    if (!active.every((p) => p.kills != null && p.offense != null)) continue;
    for (const line of active) {
      const mates = active.filter((p) => p.team === line.team);
      let t = totals.get(line.name);
      if (!t) totals.set(line.name, (t = { games: 0, own: zero(), team: zero() }));
      t.games++;
      for (const m of METRICS) {
        t.own[m] += value(line, m);
        t.team[m] += mates.reduce((sum, p) => sum + value(p, m), 0) / mates.length;
      }
    }
  }

  const out = new Map<string, RoleStats>();
  for (const [name, t] of totals) {
    const index = zero();
    for (const m of METRICS) index[m] = t.team[m] > 0 ? t.own[m] / t.team[m] : 1;
    out.set(name, { name, games: t.games, index, role: FUN_ROLES[name.toLowerCase()] ?? (t.games >= MIN_ROLE_GAMES ? roleOf(index) : null) });
  }
  return out;
}
