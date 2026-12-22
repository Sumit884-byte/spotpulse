/**
 * Diner requests + vendor shift logs.
 * Supabase when configured, otherwise an in-memory store seeded with demo requests.
 */
import type { Cuisine, DinerRequest, ShiftLog, WindowId } from "../types";
import { ZONES } from "../city";
import { CUISINE_IDS } from "../constants";
import { sbRpc, sbSelect, sbUpsert, supabaseEnabled } from "./supabase";

const g = globalThis as unknown as { __spRequests?: DinerRequest[]; __spShifts?: ShiftLog[] };

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function seedRequests(): DinerRequest[] {
  const r = rng(42);
  const windows: WindowId[] = ["breakfast", "lunch", "afternoon", "evening", "latenight"];
  // Neighbourhoods that are under-served by trucks get more requests.
  const hot: Record<string, Cuisine[]> = {
    hydepark: ["coffee", "tacos", "vegan"],
    riverside: ["tacos", "asian", "pizza"],
    mueller: ["bbq", "dessert", "coffee"],
    medical: ["sandwiches", "coffee", "asian"],
    eastcc: ["tacos", "burgers"],
    barton: ["dessert", "tacos"],
  };
  const out: DinerRequest[] = [];
  let id = 1;
  for (const z of ZONES) {
    const prefs = hot[z.id];
    const n = prefs ? 4 + Math.floor(r() * 4) : Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const ang = r() * Math.PI * 2;
      const dist = (r() * z.radiusM * 0.9) / 111_000;
      out.push({
        id: `seed-${id++}`,
        lat: z.lat + Math.sin(ang) * dist,
        lng: z.lng + (Math.cos(ang) * dist) / Math.cos((z.lat * Math.PI) / 180),
        cuisine: prefs ? prefs[Math.floor(r() * prefs.length)] : CUISINE_IDS[Math.floor(r() * CUISINE_IDS.length)],
        window: r() > 0.3 ? windows[Math.floor(r() * windows.length)] : undefined,
        votes: 1 + Math.floor(r() * 3),
        createdAt: new Date(Date.now() - r() * 40 * 3_600_000).toISOString(),
      });
    }
  }
  return out;
}

const memRequests = () => (g.__spRequests ??= seedRequests());
const memShifts = () => (g.__spShifts ??= []);

const RECENT_MS = 7 * 24 * 3_600_000;

export async function listRequests(): Promise<DinerRequest[]> {
  if (supabaseEnabled) {
    const since = new Date(Date.now() - RECENT_MS).toISOString();
    const rows = await sbSelect<{
      id: string; lat: number; lng: number; cuisine: Cuisine; window: WindowId | null; votes: number; note: string | null; created_at: string;
    }>("diner_requests", `created_at=gte.${since}&order=created_at.desc&limit=1000`);
    return rows.map((r) => ({
      id: r.id, lat: r.lat, lng: r.lng, cuisine: r.cuisine, window: r.window ?? undefined,
      votes: r.votes, note: r.note ?? undefined, createdAt: r.created_at,
    }));
  }
  const cutoff = Date.now() - RECENT_MS;
  return memRequests().filter((r) => Date.parse(r.createdAt) >= cutoff);
}

export async function addRequest(input: Omit<DinerRequest, "id" | "votes" | "createdAt">): Promise<DinerRequest> {
  const req: DinerRequest = { ...input, id: crypto.randomUUID(), votes: 1, createdAt: new Date().toISOString() };
  if (supabaseEnabled) {
    await sbUpsert("diner_requests", {
      id: req.id, lat: req.lat, lng: req.lng, cuisine: req.cuisine, window: req.window ?? null,
      votes: 1, note: req.note ?? null, created_at: req.createdAt,
    });
  } else {
    memRequests().unshift(req);
  }
  return req;
}

export async function upvoteRequest(id: string): Promise<number | null> {
  if (supabaseEnabled) {
    return sbRpc<number | null>("upvote_request", { request_id: id });
  }
  const r = memRequests().find((x) => x.id === id);
  if (!r) return null;
  r.votes += 1;
  return r.votes;
}

export async function addShift(s: ShiftLog) {
  if (supabaseEnabled) {
    await sbUpsert(
      "shift_logs",
      {
        id: s.id, vendor_id: s.vendorId, zone_id: s.zoneId, lat: s.lat, lng: s.lng, date: s.date, dow: s.dow,
        start_hour: s.startHour, end_hour: s.endHour, tier: s.tier, cuisine: s.cuisine ?? null, created_at: s.createdAt,
      },
      "id",
    );
    return;
  }
  const arr = memShifts();
  const i = arr.findIndex((x) => x.id === s.id);
  if (i >= 0) arr[i] = s;
  else arr.push(s);
}

export async function listShifts(vendorId: string): Promise<ShiftLog[]> {
  if (supabaseEnabled) {
    const rows = await sbSelect<{
      id: string; vendor_id: string; zone_id: string; lat: number; lng: number; date: string; dow: number;
      start_hour: number; end_hour: number; tier: ShiftLog["tier"]; cuisine: Cuisine | null; created_at: string;
    }>("shift_logs", `vendor_id=eq.${encodeURIComponent(vendorId)}&order=created_at.desc&limit=500`);
    return rows.map((r) => ({
      id: r.id, vendorId: r.vendor_id, zoneId: r.zone_id, lat: r.lat, lng: r.lng, date: r.date, dow: r.dow,
      startHour: r.start_hour, endHour: r.end_hour, tier: r.tier, cuisine: r.cuisine ?? undefined, createdAt: r.created_at,
    }));
  }
  return memShifts().filter((s) => s.vendorId === vendorId);
}
