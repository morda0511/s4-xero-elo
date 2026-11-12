import { promises as fs } from "node:fs";
import path from "node:path";
import type { ProcessedMatch } from "./types";

/**
 * 2v2-Turnier (Double Round Robin + Finale): Teams und Einstellungen. Die Teams stehen in data/tournament.json (auf Vercel per GitHub-API,
 * lokal direkt als Datei). Die Ergebnisse werden NICHT eingetragen, sondern aus den normalen Matchdaten
 * gelesen: Ein Spiel zählt, wenn genau die beiden Teams gegeneinander gespielt haben (nach dem Turnierstart).
 */
export interface Team {
  id: number;
  a: string;
  b: string;
  elo: number; // Durchschnitt beider Spieler beim Start
}
export interface TournamentData {
  id: string;
  createdAt: string;
  /** Letztes Match vor dem Start: nur Matches danach zählen. */
  afterMatchId: string | null;
  teams: Team[];
  bench: string[];
  /** Best-of für die Gruppenspiele (Serien) und das Finale. */
  groupBo: number;
  finalBo: number;
}
/** Beendetes Turnier mit Ergebnis (bleibt dauerhaft gespeichert). */
export interface Archived {
  id: string;
  startedAt: string;
  endedAt: string;
  groupBo: number;
  finalBo: number;
  champion: Team;
  runnerUp: Team | null;
  finalScore: string | null; // z. B. "3:1" aus Sicht des Siegers
  table: { label: string; elo: number; seriesWon: number; seriesLost: number; gamesWon: number; gamesLost: number; points: number }[];
}
interface FileShape {
  tournament: TournamentData | null;
  history?: Archived[];
}

// ---------- Speicher
const REPO = process.env.GITHUB_REPO ?? "morda0511/s4-xero-elo";
const FILE = "data/tournament.json";
const LOCAL = path.join(process.cwd(), FILE);
const useGithub = () => Boolean(process.env.VERCEL && process.env.GITHUB_TOKEN);

async function gh(p: string, init: RequestInit = {}) {
  return fetch(`https://api.github.com/repos/${REPO}/${p}`, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "s4-xero-elo",
      ...(init.headers ?? {}),
    },
  });
}

async function read(): Promise<{ data: FileShape; sha?: string }> {
  if (useGithub()) {
    const res = await gh(`contents/${FILE}`);
    if (res.status === 404) return { data: { tournament: null } };
    if (!res.ok) throw new Error(`GitHub: ${FILE} nicht lesbar (HTTP ${res.status})`);
    const json = (await res.json()) as { content: string; sha: string };
    return { data: JSON.parse(Buffer.from(json.content, "base64").toString("utf8")) as FileShape, sha: json.sha };
  }
  try {
    return { data: JSON.parse(await fs.readFile(LOCAL, "utf8")) as FileShape };
  } catch {
    return { data: { tournament: null } };
  }
}

async function write(data: FileShape, sha: string | undefined, message: string) {
  const body = JSON.stringify(data, null, 2) + "\n";
  if (useGithub()) {
    const res = await gh(`contents/${FILE}`, {
      method: "PUT",
      body: JSON.stringify({ message, content: Buffer.from(body, "utf8").toString("base64"), ...(sha ? { sha } : {}) }),
    });
    if (!res.ok) throw new Error(`GitHub: Speichern fehlgeschlagen (HTTP ${res.status})`);
    return;
  }
  await fs.writeFile(LOCAL, body);
}

export async function getTournament(): Promise<TournamentData | null> {
  return (await read()).data.tournament;
}

export async function getHistory(): Promise<Archived[]> {
  return (await read()).data.history ?? [];
}

export async function saveTournament(t: TournamentData | null, message: string, archive?: Archived | null) {
  const { data, sha } = await read();
  const history = archive ? [archive, ...(data.history ?? [])] : (data.history ?? []);
  await write({ tournament: t, history }, sha, message);
}

// ---------- Spielplan und Tabelle
export interface Game {
  matchId: string;
  winner: number; // Team-Id
  score: Record<number, number>; // Team-Id -> Punkte im Match
}
export interface Series {
  x: number; // Team-Ids (x < y)
  y: number;
  leg: 1 | 2 | 0; // 1 = Hinrunde, 2 = Rückrunde, 0 = Finale
  bo: number;
  games: Game[];
  wins: Record<number, number>;
  winner: number | null;
}
export interface Row {
  team: Team;
  seriesWon: number;
  seriesLost: number;
  points: number;
  gamesWon: number;
  gamesLost: number;
  place: number;
  tie: boolean; // gleichauf mit dem Nächsten, auch nach allen Kriterien
}
export interface Standing {
  groupSeries: Series[];
  rows: Row[];
  groupDone: boolean;
  final: Series | null;
  champion: Team | null;
  /** 2. und 3. Platz gleichauf: Entscheidungsmatch nötig */
  needsPlayoff: boolean;
}

const pairKey = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;

/** Alle 2v2-Spiele nach dem Start, die genau zwischen zwei Turnier-Teams gespielt wurden, pro Paarung in Reihenfolge. */
function gamesByPair(t: TournamentData, all: ProcessedMatch[]): Map<string, Game[]> {
  const idx = t.afterMatchId ? all.findIndex((m) => m.id === t.afterMatchId) : -1;
  const after = idx >= 0 ? all.slice(idx + 1) : t.afterMatchId ? [] : all;
  const key = (names: string[]) => [...names].sort().join("|");
  const teamByKey = new Map(t.teams.map((x) => [key([x.a, x.b]), x.id]));
  const out = new Map<string, Game[]>();
  for (const m of after) {
    if (m.players.length !== 4 || !m.winner) continue;
    const ta = teamByKey.get(key(m.players.filter((p) => p.team === "A").map((p) => p.name)));
    const tb = teamByKey.get(key(m.players.filter((p) => p.team === "B").map((p) => p.name)));
    if (ta === undefined || tb === undefined || ta === tb) continue;
    const k = pairKey(ta, tb);
    const list = out.get(k) ?? [];
    list.push({ matchId: m.id, winner: m.winner === "A" ? ta : tb, score: { [ta]: m.scoreA, [tb]: m.scoreB } });
    out.set(k, list);
  }
  return out;
}

/** Spiele einer Paarung nacheinander auf Serien (Best-of) verteilen. Rest = Spiele nach den Serien. */
function split(x: number, y: number, games: Game[], bo: number, legs: (1 | 2 | 0)[]): { series: Series[]; rest: Game[] } {
  const need = Math.ceil(bo / 2);
  const series: Series[] = legs.map((leg) => ({ x, y, leg, bo, games: [], wins: { [x]: 0, [y]: 0 }, winner: null }));
  let s = 0;
  let i = 0;
  for (; i < games.length && s < series.length; i++) {
    const cur = series[s];
    cur.games.push(games[i]);
    cur.wins[games[i].winner]++;
    if (cur.wins[x] >= need || cur.wins[y] >= need) {
      cur.winner = cur.wins[x] >= need ? x : y;
      s++;
    }
  }
  return { series, rest: games.slice(i) };
}

export function computeStanding(t: TournamentData, all: ProcessedMatch[]): Standing {
  const byPair = gamesByPair(t, all);
  const teams = t.teams;
  const groupBo = t.groupBo ?? 3;
  const finalBo = t.finalBo ?? 5;
  const finalOnly = teams.length === 2;

  const groupSeries: Series[] = [];
  const rest = new Map<string, Game[]>();
  if (finalOnly) rest.set(pairKey(teams[0].id, teams[1].id), byPair.get(pairKey(teams[0].id, teams[1].id)) ?? []);
  else {
    const per: Series[][] = [];
    for (let i = 0; i < teams.length; i++)
      for (let j = i + 1; j < teams.length; j++) {
        const x = Math.min(teams[i].id, teams[j].id);
        const y = Math.max(teams[i].id, teams[j].id);
        const k = pairKey(x, y);
        const { series, rest: r } = split(x, y, byPair.get(k) ?? [], groupBo, [1, 2]);
        per.push(series);
        rest.set(k, r);
      }
    // Hinrunde komplett, dann Rückrunde
    groupSeries.push(...per.map((s) => s[0]), ...per.map((s) => s[1]));
  }

  // Tabelle
  const stat = new Map<number, Row>(teams.map((x) => [x.id, { team: x, seriesWon: 0, seriesLost: 0, points: 0, gamesWon: 0, gamesLost: 0, place: 0, tie: false }]));
  for (const s of groupSeries) {
    for (const [a, b] of [[s.x, s.y], [s.y, s.x]] as const) {
      const r = stat.get(a)!;
      r.gamesWon += s.wins[a];
      r.gamesLost += s.wins[b];
    }
    if (s.winner !== null) {
      const w = stat.get(s.winner)!;
      const l = stat.get(s.winner === s.x ? s.y : s.x)!;
      w.seriesWon++;
      w.points += 3;
      l.seriesLost++;
    }
  }
  const h2h = (a: number, b: number, among: Set<number>) =>
    groupSeries.filter((s) => s.winner === a && among.has(s.x) && among.has(s.y)).length -
    groupSeries.filter((s) => s.winner === b && among.has(s.x) && among.has(s.y)).length;
  const rows = [...stat.values()].sort((p, q) => q.points - p.points);
  // Gleichstand: direkter Vergleich (unter den Gleichauf-Teams), Spieldifferenz, gewonnene Spiele
  let start = 0;
  const ordered: Row[] = [];
  while (start < rows.length) {
    let end = start;
    while (end + 1 < rows.length && rows[end + 1].points === rows[start].points) end++;
    const group = rows.slice(start, end + 1);
    const ids = new Set(group.map((r) => r.team.id));
    const headToHead = (r: Row) => group.reduce((s, o) => s + (o === r ? 0 : h2h(r.team.id, o.team.id, ids)), 0);
    group.sort((p, q) => headToHead(q) - headToHead(p) || q.gamesWon - q.gamesLost - (p.gamesWon - p.gamesLost) || q.gamesWon - p.gamesWon);
    for (let i = 0; i < group.length - 1; i++) {
      const p = group[i];
      const q = group[i + 1];
      p.tie = headToHead(p) === headToHead(q) && p.gamesWon - p.gamesLost === q.gamesWon - q.gamesLost && p.gamesWon === q.gamesWon;
    }
    ordered.push(...group);
    start = end + 1;
  }
  ordered.forEach((r, i) => (r.place = i + 1));
  const groupDone = finalOnly || groupSeries.every((s) => s.winner !== null);
  const needsPlayoff = !finalOnly && groupDone && ordered.length >= 3 && ordered[1].tie;

  // Finale
  let final: Series | null = null;
  if (groupDone && !needsPlayoff && ordered.length >= 2) {
    const x = Math.min(ordered[0].team.id, ordered[1].team.id);
    const y = Math.max(ordered[0].team.id, ordered[1].team.id);
    final = split(x, y, rest.get(pairKey(x, y)) ?? [], finalBo, [0]).series[0];
  }
  const champion = final?.winner != null ? (teams.find((x) => x.id === final!.winner) ?? null) : null;
  return { groupSeries, rows: ordered, groupDone, final, champion, needsPlayoff };
}

const label = (x: Team) => `${x.a} + ${x.b}`;

/** Zusammenfassung eines fertigen Turniers zum Dauerhaft-Speichern (null, solange es keinen Sieger gibt). */
export function archiveFrom(t: TournamentData, st: Standing): Archived | null {
  if (!st.champion || !st.final) return null;
  const champ = st.champion;
  const otherId = st.final.x === champ.id ? st.final.y : st.final.x;
  return {
    id: t.id,
    startedAt: t.createdAt,
    endedAt: new Date().toISOString(),
    groupBo: t.groupBo ?? 3,
    finalBo: t.finalBo ?? 5,
    champion: champ,
    runnerUp: t.teams.find((x) => x.id === otherId) ?? null,
    finalScore: `${st.final.wins[champ.id]}:${st.final.wins[otherId]}`,
    table: st.rows.map((r) => ({ label: label(r.team), elo: r.team.elo, seriesWon: r.seriesWon, seriesLost: r.seriesLost, gamesWon: r.gamesWon, gamesLost: r.gamesLost, points: r.points })),
  };
}

// ---------- Simulation (nur zum Anschauen, wird nicht gespeichert)
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Erzeugt Fantasie-Matches, mit denen das Turnier komplett durchgespielt ist. */
export function simulateMatches(t: TournamentData, seed = 7): ProcessedMatch[] {
  for (let attempt = 0; attempt < 30; attempt++) {
    const rand = rng(seed + attempt * 101);
    const out: ProcessedMatch[] = [];
    let n = 0;
    const play = (x: Team, y: Team) => {
      const pX = 1 / (1 + Math.pow(10, (y.elo - x.elo) / 400));
      const xWins = rand() < pX;
      const flip = rand() < 0.5; // Seite wechseln
      const [A, B] = flip ? [y, x] : [x, y];
      const loser = 3 + Math.floor(rand() * 7);
      const winnerIsA = (A === x) === xWins;
      out.push({
        id: `sim-${++n}`,
        playedAt: new Date().toISOString(),
        scoreA: winnerIsA ? 10 : loser,
        scoreB: winnerIsA ? loser : 10,
        winner: winnerIsA ? "A" : "B",
        players: [
          { name: A.a, team: "A", score: 0 },
          { name: A.b, team: "A", score: 0 },
          { name: B.a, team: "B", score: 0 },
          { name: B.b, team: "B", score: 0 },
        ],
      } as unknown as ProcessedMatch);
    };
    const series = (x: Team, y: Team, bo: number) => {
      const need = Math.ceil(bo / 2);
      let wx = 0;
      let wy = 0;
      while (wx < need && wy < need) {
        const before = out.length;
        play(x, y);
        if (out[before].winner === "A" ? out[before].players[0].name === x.a : out[before].players[2].name === x.a) wx++;
        else wy++;
      }
    };
    const teams = t.teams;
    if (teams.length > 2) {
      for (const leg of [1, 2]) for (let i = 0; i < teams.length; i++) for (let j = i + 1; j < teams.length; j++) series(leg === 1 ? teams[i] : teams[j], leg === 1 ? teams[j] : teams[i], t.groupBo ?? 3);
    }
    const st = computeStanding(t, out);
    if (teams.length > 2 && (!st.groupDone || st.needsPlayoff)) continue;
    const top = teams.length > 2 ? [st.rows[0].team, st.rows[1].team] : [teams[0], teams[1]];
    series(top[0], top[1], t.finalBo ?? 5);
    return out;
  }
  return [];
}
