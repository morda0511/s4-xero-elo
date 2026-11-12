import { unstable_cache } from "next/cache";
import { buildAchievements, type Achievement, type Tier } from "./achievements";
import { ALL_TIME, getDataset } from "./data";
import { processMatches } from "./elo";
import { dayKey } from "./format";

export interface Unlock {
  date: string; // yyyy-mm-dd (Spielabend)
  name: string;
  id: string;
  achName: string;
  desc: string;
  icon: string;
  tier: 1 | 2 | 3 | 4 | 5;
  value: string;
}

/** Wie viele Spielabende zurückgeschaut wird. */
const EVENINGS_BACK = 6;

/**
 * Welche Auszeichnungen wurden in den letzten Spielabenden neu erreicht (oder aufgewertet)?
 * Dazu wird die Statistik nach jedem dieser Abende neu gerechnet und mit dem Stand davor verglichen.
 */
async function compute(): Promise<Unlock[]> {
  const ds = await getDataset(ALL_TIME);
  const names = new Set(ds.players.keys());
  const matches = ds.matches;
  const days = [...new Set(matches.map((m) => dayKey(m.playedAt)))].sort();
  const last = days.slice(-EVENINGS_BACK);
  if (!last.length) return [];
  const before = days[days.length - last.length - 1] ?? null;

  const snapshot = (upTo: string | null): Map<string, Map<string, Achievement>> => {
    const out = new Map<string, Map<string, Achievement>>();
    if (!upTo) return out;
    const res = processMatches(matches.filter((m) => dayKey(m.playedAt) <= upTo));
    for (const [name, p] of res.players) {
      if (!names.has(name)) continue;
      out.set(name, new Map(buildAchievements({ p, matches: res.matches }).map((a) => [a.id, a])));
    }
    return out;
  };

  const events: Unlock[] = [];
  let prev = snapshot(before);
  for (const day of last) {
    const cur = snapshot(day);
    for (const [name, achs] of cur) {
      for (const a of achs.values()) {
        const was: Tier = prev.get(name)?.get(a.id)?.tier ?? 0;
        if (a.tier > was) events.push({ date: day, name, id: a.id, achName: a.name, desc: a.desc, icon: a.icon, tier: a.tier as 1 | 2 | 3 | 4 | 5, value: a.format(a.value) });
      }
    }
    prev = cur;
  }
  return events.sort((a, b) => b.date.localeCompare(a.date) || b.tier - a.tier || a.name.localeCompare(b.name));
}

/** Zwischengespeichert, weil die Rechnung mehrere Durchläufe über alle Matches macht. */
export const getRecentUnlocks = unstable_cache(compute, ["recent-unlocks-v3"], { revalidate: 600, tags: ["matches"] });
