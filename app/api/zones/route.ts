import { NextResponse } from "next/server";
import { scoreCity } from "@/lib/server/scoring";
import { cityNow, isValidDate } from "@/lib/time";
import { WINDOWS, windowForHour } from "@/lib/constants";
import type { CompetitionMode, WindowId } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const now = cityNow();
  const date = isValidDate(url.searchParams.get("date")) ? url.searchParams.get("date")! : now.date;
  const w = url.searchParams.get("window");
  const window: WindowId = WINDOWS.some((x) => x.id === w) ? (w as WindowId) : windowForHour(now.hour);
  const c = url.searchParams.get("comp");
  const mode: CompetitionMode = c === "gap" || c === "cluster" ? c : "balanced";

  const data = await scoreCity(date, window, mode);
  return NextResponse.json(data, { headers: { "Cache-Control": "private, max-age=60" } });
}
