import { ELO_CONFIG } from "./config";

export interface Tier {
  id: string;
  name: string;
  min: number; // inklusiv
  color: string;
}

/** Von oben nach unten sortiert. */
export const TIERS: Tier[] = [
  { id: "legend", name: "Legende", min: 1500, color: "#ff4fd8" },
  { id: "master", name: "Master", min: 1350, color: "#b06bff" },
  { id: "diamond", name: "Diamant", min: 1200, color: "#4fd2ff" },
  { id: "platinum", name: "Platin", min: 1100, color: "#3ee6b0" },
  { id: "gold", name: "Gold", min: 1000, color: "#f5c542" },
  { id: "silver", name: "Silber", min: 900, color: "#b8c4d6" },
  { id: "bronze", name: "Bronze", min: -Infinity, color: "#c98a5a" },
];

export const UNRANKED: Tier = { id: "unranked", name: "Unplatziert", min: -Infinity, color: "#5b6478" };

export function tierFor(elo: number, games: number): Tier {
  if (games < ELO_CONFIG.minGamesForTier) return UNRANKED;
  return TIERS.find((t) => elo >= t.min)!;
}

/** Fortschritt (0..1) zum nächsthöheren Tier, null wenn ganz oben. */
export function tierProgress(elo: number): { next: Tier | null; progress: number; missing: number } {
  const idx = TIERS.findIndex((t) => elo >= t.min);
  if (idx <= 0) return { next: null, progress: 1, missing: 0 };
  const cur = TIERS[idx];
  const next = TIERS[idx - 1];
  const floor = Number.isFinite(cur.min) ? cur.min : next.min - 100;
  const progress = Math.max(0, Math.min(1, (elo - floor) / (next.min - floor)));
  return { next, progress, missing: Math.ceil(next.min - elo) };
}
