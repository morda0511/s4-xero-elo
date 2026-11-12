import type { Match } from "./types";

/**
 * Spielstil-Kennzahlen wie auf der alten Seite. Anteile und Werte pro Minute sind fairer als reine Summen,
 * weil nicht jeder vorne Touchdowns macht. Gerechnet wird nur über Matches mit Xero-Details (Schaden, Spielzeit, Touchdowns).
 */
export interface StyleStats {
  name: string;
  games: number; // Matches mit Details
  tdShare: number | null; // eigene Touchdowns / Touchdowns des Teams
  dmgShare: number | null; // eigener Schaden / Schaden des Teams
  dmgPerMin: number | null;
  ptsPerMin: number | null;
  kd: number | null;
}

export function styleStats(matches: Match[]): Map<string, StyleStats> {
  const acc = new Map<
    string,
    { games: number; td: number; tdTeam: number; dmg: number; dmgTeam: number; minutes: number; score: number; kills: number; deaths: number }
  >();

  for (const m of matches) {
    const active = m.players.filter((p) => !p.left);
    if (!active.every((p) => p.damage != null && p.playtime != null && p.touchdowns != null)) continue;
    for (const p of active) {
      const mates = active.filter((x) => x.team === p.team);
      let a = acc.get(p.name);
      if (!a) acc.set(p.name, (a = { games: 0, td: 0, tdTeam: 0, dmg: 0, dmgTeam: 0, minutes: 0, score: 0, kills: 0, deaths: 0 }));
      a.games++;
      a.td += p.touchdowns ?? 0;
      a.tdTeam += mates.reduce((s, x) => s + (x.touchdowns ?? 0), 0);
      a.dmg += p.damage ?? 0;
      a.dmgTeam += mates.reduce((s, x) => s + (x.damage ?? 0), 0);
      a.minutes += (p.playtime ?? 0) / 60;
      a.score += p.score ?? 0;
      a.kills += p.kills ?? 0;
      a.deaths += p.deaths ?? 0;
    }
  }

  const out = new Map<string, StyleStats>();
  for (const [name, a] of acc) {
    out.set(name, {
      name,
      games: a.games,
      tdShare: a.tdTeam > 0 ? a.td / a.tdTeam : null,
      dmgShare: a.dmgTeam > 0 ? a.dmg / a.dmgTeam : null,
      dmgPerMin: a.minutes > 0 ? a.dmg / a.minutes : null,
      ptsPerMin: a.minutes > 0 ? a.score / a.minutes : null,
      kd: a.deaths > 0 ? a.kills / a.deaths : a.kills > 0 ? a.kills : null,
    });
  }
  return out;
}
