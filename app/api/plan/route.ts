import { NextResponse } from "next/server";
import { planSpots } from "@/lib/server/planner";
import { CITY, CUISINE_IDS } from "@/lib/constants";
import { isValidDate } from "@/lib/time";
import type { PlanInput, ShiftLog } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: Partial<PlanInput>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.cuisine || !CUISINE_IDS.includes(body.cuisine)) {
    return NextResponse.json({ error: "cuisine is required" }, { status: 400 });
  }
  const startHour = Math.max(0, Math.min(23, Math.floor(Number(body.startHour ?? 11))));
  const endHour = Math.max(startHour + 1, Math.min(startHour + 14, Math.floor(Number(body.endHour ?? 14))));
  const origin =
    body.origin && Number.isFinite(body.origin.lat) && Number.isFinite(body.origin.lng) ? body.origin : CITY.center;
  const history = Array.isArray(body.history) ? (body.history as ShiftLog[]).slice(0, 500) : [];

  const out = await planSpots({
    cuisine: body.cuisine,
    startHour,
    endHour,
    radiusKm: Math.max(0.5, Math.min(60, Number(body.radiusKm ?? 8))),
    origin,
    scope: body.scope === "week" ? "week" : "today",
    competition: body.competition === "gap" || body.competition === "cluster" ? body.competition : "balanced",
    history,
    date: isValidDate(body.date) ? body.date : undefined,
  });
  return NextResponse.json(out);
}
