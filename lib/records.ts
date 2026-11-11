import { buildEvenings } from "./evenings";
import { dayLabel } from "./format";
import type { PlayerStats, ProcessedMatch } from "./types";

export interface RecordItem {
  id: string;
  icon: string;
  label: string;
  value: string;
  holder: string;
  detail?: string;
}

/** Allzeit-Rekorde der Crew mit Namen des Rekordhalters. */
export function buildRecords(players: Map<string, PlayerStats>, matches: ProcessedMatch[]): RecordItem[] {
  type Best = { v: number; name: string; at: string } | null;
  const best: Record<"kills" | "score" | "td" | "killAssists" | "damage", Best> = { kills: null, score: null, td: null, killAssists: null, damage: null };
  let blowout: { diff: number; text: string; at: string } | null = null;

  const take = (key: keyof typeof best, v: number, name: string, at: string) => {
    if (v > 0 && (!best[key] || v > best[key]!.v)) best[key] = { v, name, at };
  };
  for (const m of matches) {
    for (const p of m.players) {
      if (!players.has(p.name)) continue;
      take("kills", p.kills ?? 0, p.name, m.playedAt);
      take("score", p.score ?? 0, p.name, m.playedAt);
      take("td", p.touchdowns ?? 0, p.name, m.playedAt);
      take("killAssists", p.killAssists ?? 0, p.name, m.playedAt);
      take("damage", p.damage ?? 0, p.name, m.playedAt);
    }
    const diff = Math.abs(m.scoreA - m.scoreB);
    if (!blowout || diff > blowout.diff) blowout = { diff, text: `${m.scoreA}:${m.scoreB}`, at: m.playedAt };
  }

  const list = [...players.values()];
  const top = (fn: (p: PlayerStats) => number) => list.reduce((a, b) => (fn(b) > fn(a) ? b : a), list[0]);
  const evenings = buildEvenings(matches);
  const wonBy = new Map<string, number>();
  for (const e of evenings) if (e.best) wonBy.set(e.best.name, (wonBy.get(e.best.name) ?? 0) + 1);
  const topEvening = [...wonBy.entries()].sort((a, b) => b[1] - a[1])[0];

  // Bestes Duo (ab 30 gemeinsamen Matches)
  let duo: { a: string; b: string; rate: number; games: number } | null = null;
  for (const p of list) {
    for (const r of Object.values(p.teammates)) {
      if (r.games < 30 || !players.has(r.name) || p.name > r.name) continue;
      const rate = r.wins / r.games;
      if (!duo || rate > duo.rate) duo = { a: p.name, b: r.name, rate, games: r.games };
    }
  }

  const out: RecordItem[] = [];
  const add = (r: RecordItem | null) => r && out.push(r);
  const when = (iso: string) => dayLabel(iso).replace(/^[^,]+, /, "");
  if (best.kills) add({ id: "kills", icon: "🌪️", label: "Meiste Kills in einem Match", value: String(best.kills.v), holder: best.kills.name, detail: when(best.kills.at) });
  if (best.score) add({ id: "score", icon: "🚀", label: "Höchster Score in einem Match", value: String(best.score.v), holder: best.score.name, detail: when(best.score.at) });
  if (best.td) add({ id: "td", icon: "🏈", label: "Meiste Touchdowns in einem Match", value: String(best.td.v), holder: best.td.name, detail: when(best.td.at) });
  if (best.killAssists) add({ id: "ka", icon: "🤝", label: "Meiste Kill-Assists in einem Match", value: String(best.killAssists.v), holder: best.killAssists.name, detail: when(best.killAssists.at) });
  if (best.damage) add({ id: "dmg", icon: "💣", label: "Höchster Schaden in einem Match", value: best.damage.v.toLocaleString("de-DE"), holder: best.damage.name, detail: when(best.damage.at) });
  if (list.length) {
    const s = top((p) => p.bestWinStreak);
    add({ id: "streak", icon: "🔥", label: "Längste Siegesserie", value: `${s.bestWinStreak} Siege`, holder: s.name });
    const l = top((p) => Math.abs(p.worstLoseStreak));
    add({ id: "lose", icon: "🛡️", label: "Längste Niederlagenserie", value: `${Math.abs(l.worstLoseStreak)} Niederlagen`, holder: l.name });
    const e = top((p) => p.peakElo);
    add({ id: "elo", icon: "📈", label: "Höchste ELO", value: String(e.peakElo), holder: e.name });
    const g = top((p) => p.games);
    add({ id: "games", icon: "🎖️", label: "Meiste Matches", value: String(g.games), holder: g.name });
    const mv = top((p) => p.mvps);
    add({ id: "mvp", icon: "⭐", label: "Meiste MVPs", value: String(mv.mvps), holder: mv.name });
    const tdAll = top((p) => p.touchdowns);
    add({ id: "tdall", icon: "🎯", label: "Meiste Touchdowns insgesamt", value: String(tdAll.touchdowns), holder: tdAll.name });
  }
  if (topEvening) add({ id: "evening", icon: "🏆", label: "Meiste Titel Spieler des Abends", value: `${topEvening[1]}×`, holder: topEvening[0] });
  if (duo) add({ id: "duo", icon: "💞", label: "Bestes Duo", value: `${Math.round(duo.rate * 100)} %`, holder: `${duo.a} + ${duo.b}`, detail: `${duo.games} gemeinsame Matches` });
  if (blowout) add({ id: "blowout", icon: "💥", label: "Höchster Punkteabstand", value: blowout.text, holder: "Crew-Match", detail: when(blowout.at) });
  return out;
}
