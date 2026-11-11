import type { Match, Season } from "./types";

/** Deterministischer Zufall, damit die Demo bei jedem Build gleich aussieht. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const NAMES = [
  "Kaito", "NeonFox", "Zed", "Mira", "Blitz", "Ryuu", "Sora", "Vex",
  "Hikari", "Draven", "Lumi", "Kuro", "Akira", "Nyx", "Raze", "Yuki",
];

/** Erzeugt ~260 realistische Touchdown-Matches über ~5 Monate. */
export function demoMatches(): Match[] {
  const r = rng(42);
  const skill = Object.fromEntries(NAMES.map((n, i) => [n, 0.35 + ((i * 37) % 16) / 24 + r() * 0.2]));
  const maps = ["Station-2", "Neden-3", "Highway", "Tunnel", "Circle-1", "Colosseum"];
  const out: Match[] = [];
  const start = Date.UTC(2026, 5, 1);
  for (let i = 0; i < 260; i++) {
    const size = r() < 0.6 ? 4 : r() < 0.5 ? 3 : 5;
    const pool = [...NAMES].sort(() => r() - 0.5).slice(0, size * 2);
    const A = pool.slice(0, size);
    const B = pool.slice(size);
    const sA = A.reduce((s, n) => s + skill[n], 0);
    const sB = B.reduce((s, n) => s + skill[n], 0);
    const pA = sA / (sA + sB);
    const aWins = r() < pA + (r() - 0.5) * 0.15;
    const loserScore = Math.floor(r() * 10 * (aWins ? 1 - pA : pA) * 1.8);
    const scoreA = aWins ? 10 : Math.min(9, loserScore);
    const scoreB = aWins ? Math.min(9, loserScore) : 10;
    const mk = (names: string[], team: "A" | "B", teamScore: number) =>
      names.map((name) => {
        const k = Math.round(skill[name] * 12 * (0.5 + r()));
        const td = Math.round((teamScore / names.length) * (0.4 + r() * 1.2) * skill[name]);
        return {
          name,
          team,
          kills: k,
          deaths: Math.round((1.4 - skill[name]) * 10 * (0.5 + r())),
          touchdowns: td,
          score: k * 2 + td * 10 + Math.round(r() * 15),
        };
      });
    out.push({
      id: `demo-${i + 1}`,
      playedAt: new Date(start + i * 13.5 * 3600_000 + Math.floor(r() * 3600_000)).toISOString(),
      map: maps[Math.floor(r() * maps.length)],
      mode: "TD",
      scoreA,
      scoreB,
      players: [...mk(A, "A", scoreA), ...mk(B, "B", scoreB)],
    });
  }
  return out;
}

export function demoSeasons(): Season[] {
  return [
    { id: "s1", name: "Saison 1", startsAt: "2026-06-01T00:00:00Z", endsAt: "2026-08-31T23:59:59Z" },
    { id: "s2", name: "Saison 2", startsAt: "2026-09-01T00:00:00Z", endsAt: null },
  ];
}
