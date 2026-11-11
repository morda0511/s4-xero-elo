import { buildEvenings } from "./evenings";
import type { PlayerStats, ProcessedMatch } from "./types";

/** Stufe: 0 = noch nicht erreicht, 1 = Bronze, 2 = Silber, 3 = Gold. */
export type Tier = 0 | 1 | 2 | 3;
export const TIER_NAME = ["–", "Bronze", "Silber", "Gold"] as const;
export const TIER_COLOR = ["#5b6478", "#cd8a52", "#cfd8e6", "#f5c542"] as const;

export interface Achievement {
  id: string;
  icon: string;
  name: string;
  desc: string; // was gezählt wird
  value: number; // aktueller Wert
  thresholds: [number, number, number];
  tier: Tier;
  next: number | null; // nächste Schwelle, null = Gold
  format: (v: number) => string;
}

const int = (v: number) => String(Math.round(v));
const pct = (v: number) => `${Math.round(v * 100)} %`;

function tierOf(value: number, t: [number, number, number]): Tier {
  return (value >= t[2] ? 3 : value >= t[1] ? 2 : value >= t[0] ? 1 : 0) as Tier;
}

interface Ctx {
  p: PlayerStats; // Allzeit-Werte
  matches: ProcessedMatch[]; // alle Matches (Allzeit)
}

/** Siege als klarer Außenseiter (Team hatte laut ELO unter 30 % Siegchance). */
function upsetWins(name: string, matches: ProcessedMatch[]): number {
  let n = 0;
  for (const m of matches) {
    const me = m.players.find((p) => p.name === name);
    if (!me || m.winner !== me.team) continue;
    const chance = me.team === "A" ? m.winProbA : 1 - m.winProbA;
    if (chance < 0.3) n++;
  }
  return n;
}

export function buildAchievements({ p, matches }: Ctx): Achievement[] {
  const eveningsWon = buildEvenings(matches).filter((e) => e.best?.name === p.name).length;
  const reliable = p.games >= 100 ? p.winrate : 0;

  const defs: Omit<Achievement, "tier" | "next">[] = [
    { id: "streak", icon: "🔥", name: "Serienläufer", desc: "längste Siegesserie", value: p.bestWinStreak, thresholds: [5, 10, 15], format: (v) => `${int(v)} Siege` },
    { id: "mvp", icon: "⭐", name: "MVP-Maschine", desc: "Matches mit dem höchsten Score", value: p.mvps, thresholds: [25, 75, 150], format: int },
    { id: "veteran", icon: "🎖️", name: "Veteran", desc: "gewertete Matches", value: p.games, thresholds: [100, 250, 500], format: int },
    { id: "evening", icon: "🏆", name: "Spieler des Abends", desc: "Spielabende als Bester", value: eveningsWon, thresholds: [3, 10, 20], format: int },
    { id: "upset", icon: "🗡️", name: "Außenseiter", desc: "Siege mit unter 30 % Siegchance", value: upsetWins(p.name, matches), thresholds: [5, 15, 30], format: int },
    { id: "td", icon: "🎯", name: "Touchdown-Jäger", desc: "erzielte Touchdowns", value: p.touchdowns, thresholds: [200, 500, 1000], format: int },
    { id: "kills", icon: "💀", name: "Kill-Maschine", desc: "Kills (Matches mit Details)", value: p.kills, thresholds: [1000, 3000, 6000], format: int },
    { id: "peak", icon: "📈", name: "Hoch hinaus", desc: "höchste ELO", value: p.peakElo, thresholds: [1600, 1700, 1800], format: int },
    { id: "reliable", icon: "✅", name: "Zuverlässig", desc: "Winrate (ab 100 Matches)", value: reliable, thresholds: [0.55, 0.6, 0.65], format: pct },
  ];

  return defs.map((d) => {
    const tier = tierOf(d.value, d.thresholds);
    return { ...d, tier, next: tier === 3 ? null : d.thresholds[tier] };
  });
}
