import { NextResponse } from "next/server";
import { addRequest, listRequests, upvoteRequest } from "@/lib/server/store";
import { CUISINE_IDS, WINDOWS } from "@/lib/constants";
import { distanceKm } from "@/lib/server/scoring";
import { CITY } from "@/lib/constants";
import type { Cuisine, WindowId } from "@/lib/types";

export const dynamic = "force-dynamic";

// Naive per-IP rate limit (in-memory) to keep the public portal from being spammed.
const g = globalThis as unknown as { __spRate?: Map<string, number[]> };
const hits: Map<string, number[]> = (g.__spRate ??= new Map());
function limited(ip: string, max = 20, windowMs = 10 * 60_000) {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > max;
}

export async function GET() {
  const requests = await listRequests();
  return NextResponse.json({ requests });
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return NextResponse.json({ error: "Too many requests, try again later" }, { status: 429 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body.action === "upvote") {
    if (typeof body.id !== "string") return NextResponse.json({ error: "id required" }, { status: 400 });
    const votes = await upvoteRequest(body.id);
    if (votes == null) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ id: body.id, votes });
  }

  const lat = Number(body.lat), lng = Number(body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return NextResponse.json({ error: "lat/lng required" }, { status: 400 });
  if (distanceKm({ lat, lng }, CITY.center) > 80) return NextResponse.json({ error: "Outside service area" }, { status: 400 });
  if (!CUISINE_IDS.includes(body.cuisine as Cuisine)) return NextResponse.json({ error: "cuisine required" }, { status: 400 });
  const window = WINDOWS.some((w) => w.id === body.window) ? (body.window as WindowId) : undefined;
  const note = typeof body.note === "string" ? body.note.slice(0, 140) : undefined;

  const created = await addRequest({ lat, lng, cuisine: body.cuisine as Cuisine, window, note });
  return NextResponse.json(created, { status: 201 });
}
