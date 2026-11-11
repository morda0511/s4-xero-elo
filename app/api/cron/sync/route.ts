import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { hasDb, loadCrewFromDb, upsertMatches } from "@/lib/db";
import { syncFromXero } from "@/lib/sources/xero";

export const maxDuration = 60;

/**
 * GET /api/cron/sync – holt neue Matches von Xero.
 * Vercel-Cron schickt automatisch "Authorization: Bearer <CRON_SECRET>".
 * Externe Cron-Dienste (cron-job.org, GitHub Actions) müssen denselben Header setzen.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Nicht autorisiert" }, { status: 401 });
  }
  if (!hasDb()) return NextResponse.json({ error: "DATABASE_URL ist nicht gesetzt" }, { status: 500 });

  const { matches, errors } = await syncFromXero(await loadCrewFromDb());
  const saved = matches.length ? await upsertMatches(matches, "xero") : 0;
  if (saved) revalidateTag("matches");
  return NextResponse.json({ fetched: matches.length, saved, errors });
}
