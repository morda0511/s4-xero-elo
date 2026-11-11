import postgres from "postgres";
import type { Match, MatchPlayer, Season } from "./types";

let _sql: ReturnType<typeof postgres> | null = null;

export function hasDb() {
  return Boolean(process.env.DATABASE_URL);
}

export function sql() {
  if (!_sql) {
    _sql = postgres(process.env.DATABASE_URL!, { ssl: "require", max: 3, idle_timeout: 20, prepare: false });
  }
  return _sql;
}

export async function loadMatchesFromDb(): Promise<Match[]> {
  const db = sql();
  const rows = await db<
    { id: string; played_at: Date; map: string | null; mode: string | null; score_a: number; score_b: number; players: MatchPlayer[] }[]
  >`
    SELECT m.id, m.played_at, m.map, m.mode, m.score_a, m.score_b,
      COALESCE(json_agg(json_build_object(
        'name', COALESCE(a.canonical, mp.name), 'team', mp.team, 'score', mp.score,
        'kills', mp.kills, 'deaths', mp.deaths, 'touchdowns', mp.touchdowns
      )) FILTER (WHERE mp.name IS NOT NULL), '[]') AS players
    FROM matches m
    LEFT JOIN match_players mp ON mp.match_id = m.id
    LEFT JOIN player_aliases a ON a.alias = mp.name
    WHERE NOT m.ignored
    GROUP BY m.id
    ORDER BY m.played_at`;
  return rows.map((r) => ({
    id: r.id,
    playedAt: new Date(r.played_at).toISOString(),
    map: r.map,
    mode: r.mode,
    scoreA: r.score_a,
    scoreB: r.score_b,
    players: r.players,
  }));
}

export async function loadSeasonsFromDb(): Promise<Season[]> {
  const rows = await sql()<{ id: number; name: string; starts_at: Date; ends_at: Date | null }[]>`
    SELECT id, name, starts_at, ends_at FROM seasons ORDER BY starts_at`;
  return rows.map((r) => ({
    id: String(r.id),
    name: r.name,
    startsAt: new Date(r.starts_at).toISOString(),
    endsAt: r.ends_at ? new Date(r.ends_at).toISOString() : null,
  }));
}

export async function loadCrewFromDb(): Promise<string[]> {
  const rows = await sql()<{ name: string }[]>`SELECT name FROM crew_members ORDER BY lower(name)`;
  return rows.map((r) => r.name);
}

export async function addCrewMembers(names: string[]) {
  for (const n of names) await sql()`INSERT INTO crew_members (name) VALUES (${n}) ON CONFLICT DO NOTHING`;
}

export async function removeCrewMember(name: string) {
  await sql()`DELETE FROM crew_members WHERE name = ${name}`;
}

/** Alle Namen, die je in einem Match vorkamen (für Vorschläge im Admin). */
export async function loadAllPlayerNames(): Promise<{ name: string; games: number; last: string }[]> {
  const rows = await sql()<{ name: string; games: number; last: Date }[]>`
    SELECT COALESCE(a.canonical, mp.name) AS name, count(*)::int AS games, max(m.played_at) AS last
    FROM match_players mp JOIN matches m ON m.id = mp.match_id
    LEFT JOIN player_aliases a ON a.alias = mp.name
    GROUP BY 1 ORDER BY games DESC`;
  return rows.map((r) => ({ name: r.name, games: r.games, last: new Date(r.last).toISOString() }));
}

/** Upsert – gleiche Match-ID wird überschrieben, Duplikate aus mehreren Spielerprofilen sind also egal. */
export async function upsertMatches(matches: Match[], source: string): Promise<number> {
  const db = sql();
  let n = 0;
  for (const m of matches) {
    await db.begin(async (tx) => {
      await tx`
        INSERT INTO matches (id, played_at, map, mode, score_a, score_b, source)
        VALUES (${m.id}, ${m.playedAt}, ${m.map ?? null}, ${m.mode ?? "TD"}, ${m.scoreA}, ${m.scoreB}, ${source})
        ON CONFLICT (id) DO UPDATE SET played_at = EXCLUDED.played_at, map = EXCLUDED.map,
          mode = EXCLUDED.mode, score_a = EXCLUDED.score_a, score_b = EXCLUDED.score_b`;
      await tx`DELETE FROM match_players WHERE match_id = ${m.id}`;
      for (const p of m.players) {
        await tx`
          INSERT INTO match_players (match_id, name, team, score, kills, deaths, touchdowns)
          VALUES (${m.id}, ${p.name}, ${p.team}, ${p.score ?? 0}, ${p.kills ?? null}, ${p.deaths ?? null}, ${p.touchdowns ?? null})`;
      }
    });
    n++;
  }
  return n;
}
