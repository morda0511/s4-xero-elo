import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { hasDb, upsertMatches } from "@/lib/db";
import { parseMatches } from "@/lib/validate";

/**
 * POST /api/ingest
 * Header: Authorization: Bearer <INGEST_TOKEN>
 * Body:   { "source": "bot", "matches": [ { id, playedAt, map, scoreA, scoreB, players: [{ name, team, score, kills, deaths, touchdowns }] } ] }
 *
 * Damit kann jede Datenquelle Matches einspielen: ein Discord-Bot, ein Skript,
 * das Tool deines Kollegen oder ein Server-Plugin. Gleiche IDs werden überschrieben.
 */
export async function POST(req: Request) {
  const token = process.env.INGEST_TOKEN;
  if (!token || req.headers.get("authorization") !== `Bearer ${token}`) {
    return NextResponse.json({ error: "Nicht autorisiert" }, { status: 401 });
  }
  if (!hasDb()) return NextResponse.json({ error: "DATABASE_URL ist nicht gesetzt" }, { status: 500 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Ungültiges JSON" }, { status: 400 });
  }
  const { matches, errors } = parseMatches(body);
  const source = String((body as { source?: string })?.source ?? "api");
  const saved = matches.length ? await upsertMatches(matches, source) : 0;
  if (saved) revalidateTag("matches");
  return NextResponse.json({ saved, errors }, { status: errors.length && !saved ? 400 : 200 });
}
