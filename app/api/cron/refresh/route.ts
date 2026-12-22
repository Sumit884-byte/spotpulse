import { NextResponse } from "next/server";
import { ZONES } from "@/lib/city";
import { besttimeEnabled, besttimeUsage, getVenueForecast } from "@/lib/server/busyness";
import { cacheGet } from "@/lib/server/cache";

export const dynamic = "force-dynamic";

/**
 * Smart refresh, meant for a weekly cron (e.g. Vercel Cron / Supabase pg_cron, Mon 4 AM).
 * Re-fetches BestTime forecasts only for venues whose cached forecast is older than
 * `maxAgeDays` (default 28 — busyness patterns are stable), highest-weight anchors first,
 * stopping at `limit` calls so one run never drains the monthly budget.
 *
 *   GET /api/cron/refresh?maxAgeDays=28&limit=10   Authorization: Bearer $CRON_SECRET
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!besttimeEnabled) return NextResponse.json({ skipped: "BESTTIME_API_KEY_PRIVATE not set" });

  const url = new URL(req.url);
  const maxAgeMs = Number(url.searchParams.get("maxAgeDays") ?? 28) * 86_400_000;
  const limit = Number(url.searchParams.get("limit") ?? 10);

  const venues = ZONES.flatMap((z) => z.venues).filter((v) => v.besttime).sort((a, b) => b.weight - a.weight);
  const refreshed: string[] = [];
  for (const v of venues) {
    if (refreshed.length >= limit) break;
    const hit = await cacheGet(`besttime:${v.id}`);
    if (hit && Date.now() - hit.storedAt < maxAgeMs) continue;
    await getVenueForecast(v, { force: true });
    refreshed.push(v.id);
  }
  return NextResponse.json({ refreshed, usage: await besttimeUsage() });
}
