import { NextResponse } from "next/server";
import { addShift, listShifts } from "@/lib/server/store";
import type { ShiftLog } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Optional server backup of a vendor's private shift log, keyed by an anonymous device id. */
export async function GET(req: Request) {
  const vendorId = new URL(req.url).searchParams.get("vendorId");
  if (!vendorId) return NextResponse.json({ error: "vendorId required" }, { status: 400 });
  return NextResponse.json({ shifts: await listShifts(vendorId) });
}

export async function POST(req: Request) {
  let s: ShiftLog;
  try {
    s = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!s?.id || !s.vendorId || !s.zoneId || !["slow", "steady", "soldout"].includes(s.tier)) {
    return NextResponse.json({ error: "id, vendorId, zoneId and tier are required" }, { status: 400 });
  }
  await addShift(s);
  return NextResponse.json({ ok: true });
}
