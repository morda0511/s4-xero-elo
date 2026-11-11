import { buildEvenings } from "./evenings";
import type { PlayerStats, ProcessedMatch } from "./types";

/** Stufe: 0 = noch nicht erreicht, 1 = Bronze, 2 = Silber, 3 = Gold. */
export type Tier = 0 | 1 | 2 | 3;
export const TIER_NAME = ["–", "Bronze", "Silber", "Gold"] as const;
export const TIER_COLOR = ["#5b6478", "#cd8a52", "#cfd8e6", "#f5c542"] as const;

export type Category = "Siege & Serien" | "Kampf" | "Spielziel" | "Teamplay" | "Auftritte" | "ELO";
export const CATEGORIES: Category[] = ["Siege & Serien", "Kampf", "Spielziel", "Teamplay", "Auftritte", "ELO"];

export interface Achievement {
  id: string;
  category: Category;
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
const dec = (v: number) => v.toFixed(2).replace(".", ",");
const k = (v: number) => `${Math.round(v / 1000)}k`;

function tierOf(value: number, t: [number, number, number]): Tier {
  return (value >= t[2] ? 3 : value >= t[1] ? 2 : value >= t[0] ? 1 : 0) as Tier;
}

interface Ctx {
  p: PlayerStats; // Allzeit-Werte
  matches: ProcessedMatch[]; // alle Matches (Allzeit)
}

/** Alles, was nicht schon in PlayerStats steht: Summen und Einzelmatch-Rekorde aus den Matches. */
function scan(name: string, matches: ProcessedMatch[]) {
  const s = {
    killAssists: 0, damage: 0, goalAssists: 0, rebounds: 0, offense: 0, defense: 0,
    maxScore: 0, maxTd: 0, maxKills: 0, blowouts: 0, nailbiters: 0, upsets: 0, days: new Set<string>(),
  };
  for (const m of matches) {
    const me = m.players.find((p) => p.name === name);
    if (!me) continue;
    s.killAssists += me.killAssists ?? 0;
    s.damage += me.damage ?? 0;
    s.goalAssists += me.assists ?? 0;
    s.rebounds += me.rebounds ?? 0;
    s.offense += me.offense ?? 0;
    s.defense += me.defense ?? 0;
    s.maxScore = Math.max(s.maxScore, me.score ?? 0);
    s.maxTd = Math.max(s.maxTd, me.touchdowns ?? 0);
    s.maxKills = Math.max(s.maxKills, me.kills ?? 0);
    s.days.add(m.playedAt.slice(0, 10));
    if (m.winner === me.team) {
      const diff = Math.abs(m.scoreA - m.scoreB);
      if (diff >= 7) s.blowouts++;
      if (diff === 1) s.nailbiters++;
      const chance = me.team === "A" ? m.winProbA : 1 - m.winProbA;
      if (chance < 0.3) s.upsets++;
    }
  }
  return s;
}

export function buildAchievements({ p, matches }: Ctx): Achievement[] {
  const s = scan(p.name, matches);
  const eveningsWon = buildEvenings(matches).filter((e) => e.best?.name === p.name).length;
  const mates = Object.values(p.teammates);
  const bestDuo = mates.filter((r) => r.games >= 30).reduce((best, r) => Math.max(best, r.wins / r.games), 0);
  const reliable = p.games >= 100 ? p.winrate : 0;
  const kd = p.games >= 100 && p.kd ? p.kd : 0;

  type Def = Omit<Achievement, "tier" | "next">;
  const defs: Def[] = [
    // --- Siege & Serien
    { id: "wins", category: "Siege & Serien", icon: "🏅", name: "Sieger", desc: "gewonnene Matches", value: p.wins, thresholds: [25, 100, 200], format: int },
    { id: "streak", category: "Siege & Serien", icon: "🔥", name: "Serienläufer", desc: "längste Siegesserie", value: p.bestWinStreak, thresholds: [5, 10, 15], format: (v) => `${int(v)} Siege` },
    { id: "reliable", category: "Siege & Serien", icon: "✅", name: "Zuverlässig", desc: "Winrate (ab 100 Matches)", value: reliable, thresholds: [0.55, 0.6, 0.65], format: pct },
    { id: "nerves", category: "Siege & Serien", icon: "🧊", name: "Nervenstark", desc: "Siege mit nur 1 Punkt Vorsprung", value: s.nailbiters, thresholds: [5, 15, 25], format: int },
    { id: "blowout", category: "Siege & Serien", icon: "💥", name: "Kantersieger", desc: "Siege mit 7+ Punkten Vorsprung", value: s.blowouts, thresholds: [5, 15, 30], format: int },
    { id: "upset", category: "Siege & Serien", icon: "🗡️", name: "Außenseiter", desc: "Siege mit unter 30 % Siegchance", value: s.upsets, thresholds: [3, 8, 15], format: int },
    { id: "grit", category: "Siege & Serien", icon: "🛡️", name: "Eisenharter Wille", desc: "längste Niederlagenserie überstanden", value: Math.abs(p.worstLoseStreak), thresholds: [5, 8, 12], format: (v) => `${int(v)} Niederlagen` },

    // --- Kampf
    { id: "kills", category: "Kampf", icon: "💀", name: "Kill-Maschine", desc: "Kills insgesamt", value: p.kills, thresholds: [1000, 3000, 6000], format: int },
    { id: "killassists", category: "Kampf", icon: "🤝", name: "Kill-Assist-König", desc: "Kill-Assists insgesamt", value: s.killAssists, thresholds: [100, 250, 400], format: int },
    { id: "damage", category: "Kampf", icon: "💣", name: "Schadensmaschine", desc: "verursachter Schaden", value: s.damage, thresholds: [100000, 400000, 800000], format: k },
    { id: "kd", category: "Kampf", icon: "🩸", name: "Überlebenskünstler", desc: "K/D (ab 100 Matches)", value: kd, thresholds: [0.35, 0.5, 0.65], format: dec },
    { id: "killspree", category: "Kampf", icon: "🌪️", name: "Kill-Rausch", desc: "meiste Kills in einem Match", value: s.maxKills, thresholds: [20, 30, 40], format: int },

    // --- Spielziel
    { id: "td", category: "Spielziel", icon: "🎯", name: "Touchdown-Jäger", desc: "erzielte Touchdowns", value: p.touchdowns, thresholds: [200, 500, 1000], format: int },
    { id: "tdshow", category: "Spielziel", icon: "🏈", name: "Touchdown-Show", desc: "meiste Touchdowns in einem Match", value: s.maxTd, thresholds: [5, 8, 10], format: int },
    { id: "assists", category: "Spielziel", icon: "🎁", name: "Vorlagengeber", desc: "Touchdown-Vorlagen", value: s.goalAssists, thresholds: [25, 75, 150], format: int },
    { id: "rebounds", category: "Spielziel", icon: "🔄", name: "Rebound-König", desc: "Rebounds insgesamt", value: s.rebounds, thresholds: [500, 2000, 4000], format: int },
    { id: "offense", category: "Spielziel", icon: "⚔️", name: "Offensiv-Profi", desc: "Offense-Punkte (Fumbi-Träger schützen)", value: s.offense, thresholds: [100, 300, 600], format: int },
    { id: "defense", category: "Spielziel", icon: "🧱", name: "Mauer", desc: "Defense-Punkte (Angriffe stoppen)", value: s.defense, thresholds: [500, 1500, 2800], format: int },

    // --- Teamplay
    { id: "mates", category: "Teamplay", icon: "👥", name: "Teamplayer", desc: "verschiedene Mitspieler", value: mates.length, thresholds: [5, 8, 10], format: int },
    { id: "duo", category: "Teamplay", icon: "💞", name: "Dream Team", desc: "beste Duo-Winrate (ab 30 gemeinsamen Matches)", value: bestDuo, thresholds: [0.6, 0.65, 0.7], format: pct },

    // --- Auftritte
    { id: "veteran", category: "Auftritte", icon: "🎖️", name: "Veteran", desc: "gewertete Matches", value: p.games, thresholds: [100, 250, 500], format: int },
    { id: "regular", category: "Auftritte", icon: "📅", name: "Stammgast", desc: "Spieltage", value: s.days.size, thresholds: [10, 30, 50], format: int },
    { id: "mvp", category: "Auftritte", icon: "⭐", name: "MVP-Maschine", desc: "Matches mit dem höchsten Score", value: p.mvps, thresholds: [25, 75, 150], format: int },
    { id: "evening", category: "Auftritte", icon: "🏆", name: "Spieler des Abends", desc: "Spielabende als Bester", value: eveningsWon, thresholds: [3, 10, 20], format: int },
    { id: "record", category: "Auftritte", icon: "🚀", name: "Rekord-Match", desc: "höchster Score in einem Match", value: s.maxScore, thresholds: [200, 280, 340], format: int },

    // --- ELO
    { id: "peak", category: "ELO", icon: "📈", name: "Hoch hinaus", desc: "höchste ELO", value: p.peakElo, thresholds: [1600, 1700, 1800], format: int },
    { id: "phoenix", category: "ELO", icon: "🦅", name: "Phoenix", desc: "ELO-Aufstieg vom Tiefstwert", value: Math.max(0, p.elo - p.lowestElo), thresholds: [75, 150, 250], format: (v) => `+${int(v)}` },
  ];

  return defs.map((d) => {
    const tier = tierOf(d.value, d.thresholds);
    return { ...d, tier, next: tier === 3 ? null : d.thresholds[tier] };
  });
}
