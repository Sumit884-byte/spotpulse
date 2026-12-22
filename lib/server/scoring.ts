/**
 * Demand Score engine.
 *
 *   hourly demand = 0.42·busyness + 0.18·street + 0.22·catalysts + 0.18·requests
 *                   × competition multiplier (depends on vendor preference)
 *   window score  = 0.6·peak hour + 0.4·window mean
 *
 * All four signals are 0–100. Busyness already includes holiday / campus-break / weather
 * modifiers on each anchor venue; the catalyst signal carries events, holidays and weather
 * so the vendor can see *why*.
 */
import type {
  CompetitionMode, Cuisine, DinerRequest, Holiday, Reason, ScoredZone, ShiftLog, WindowId, Zone, ZonesResponse,
} from "../types";
import { CAMPUS_BREAKS, EVENTS, HOLIDAYS, TRUCKS, ZONES } from "../city";
import { cuisineEmoji, windowById, windowForHour } from "../constants";
import { addDays, dowOf, fmtHour, fmtRange, inRange } from "../time";
import { getVenueForecast, type VenueForecast } from "./busyness";
import { describeWeather, getWeather, type WeatherByDate, type WeatherHour } from "./weather";
import { listRequests } from "./store";

// ---------- geo ----------

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function nearestZone(lat: number, lng: number, maxKm = 1.5): Zone | null {
  let best: Zone | null = null;
  let bestD = Infinity;
  for (const z of ZONES) {
    const d = distanceKm({ lat, lng }, z);
    if (d < bestD) {
      bestD = d;
      best = z;
    }
  }
  return bestD <= maxKm ? best : null;
}

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));

// ---------- street & intersection context (static, OSM-derived) ----------

const TYPE_BASE = { pedestrian: 92, secondary: 80, primary: 68, residential: 48, service: 20 } as const;

function corridorScore(c: Zone["corridors"][number]) {
  return clamp(TYPE_BASE[c.type] + (c.intersectionLegs - 3) * 6 + c.visibility * 12 - 6);
}

const STREET = new Map(
  ZONES.map((z) => {
    const scores = z.corridors.map(corridorScore);
    const max = Math.max(...scores);
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    const best = z.corridors[scores.indexOf(max)];
    return [z.id, { score: Math.round(0.65 * max + 0.35 * avg), best }];
  }),
);

function share(z: Zone, pred: (v: Zone["venues"][number]) => boolean) {
  const tot = z.venues.reduce((a, v) => a + v.weight, 0);
  return z.venues.filter(pred).reduce((a, v) => a + v.weight, 0) / tot;
}

// ---------- context ----------

export interface Shared {
  forecasts: Map<string, VenueForecast>;
  weather: WeatherByDate | null;
  requests: DinerRequest[];
  zoneRequests: Map<string, DinerRequest[]>;
  nowMs: number;
}

export interface Ctx extends Shared {
  date: string;
  dow: number;
  weatherDay: WeatherHour[] | null;
  holiday?: Holiday;
  campusBreak?: string;
}

export async function loadShared(): Promise<Shared> {
  const venues = ZONES.flatMap((z) => z.venues);
  const [forecastList, weather, requests] = await Promise.all([
    Promise.all(venues.map((v) => getVenueForecast(v))),
    getWeather(),
    listRequests().catch(() => [] as DinerRequest[]),
  ]);
  const forecasts = new Map(venues.map((v, i) => [v.id, forecastList[i]]));
  const zoneRequests = new Map<string, DinerRequest[]>();
  for (const r of requests) {
    const z = nearestZone(r.lat, r.lng, 1.2);
    if (z) (zoneRequests.get(z.id) ?? zoneRequests.set(z.id, []).get(z.id)!).push(r);
  }
  return { forecasts, weather, requests, zoneRequests, nowMs: Date.now() };
}

export function makeCtx(shared: Shared, date: string): Ctx {
  return {
    ...shared,
    date,
    dow: dowOf(date),
    weatherDay: shared.weather?.[date] ?? null,
    holiday: HOLIDAYS.find((h) => h.date === date),
    campusBreak: CAMPUS_BREAKS.find((b) => inRange(date, b.from, b.to))?.label,
  };
}

function weatherAt(ctx: Ctx, hour: number): WeatherHour | undefined {
  if (hour >= 24) return ctx.weather?.[addDays(ctx.date, 1)]?.[hour - 24] ?? ctx.weatherDay?.[23];
  return ctx.weatherDay?.[hour];
}

// ---------- per-venue modifiers ----------

function venueMultiplier(v: Zone["venues"][number], ctx: Ctx, hour: number, wx?: WeatherHour) {
  let m = 1;
  const a = v.archetype;
  if (ctx.campusBreak && a === "campus") m *= 0.35;

  const hol = ctx.holiday;
  if (hol?.kind === "closed") {
    m *= { office: 0.15, campus: 0.3, retail: 0.35, transit: 0.3, nightlife: 0.5, hospital: 0.85, park: 0.9, residential: 1.1 }[a];
  } else if (hol?.kind === "leisure") {
    m *= { office: 0.25, campus: 0.4, retail: 1.1, transit: 0.5, nightlife: 1.1, hospital: 0.95, park: 1.25, residential: 1.1 }[a];
  } else if (hol?.kind === "eve") {
    const nye = hol.date.endsWith("12-31");
    m *= {
      office: hour >= 13 ? 0.2 : 0.5,
      campus: 0.5,
      retail: hour < 16 ? 1.2 : 0.5,
      transit: 0.5,
      nightlife: nye ? 1.3 : 0.6,
      hospital: 0.95,
      park: nye ? 1.1 : 0.8,
      residential: 1.1,
    }[a];
  }

  if (wx) {
    const outdoor = v.outdoor || a === "park";
    if (outdoor) {
      if (wx.precipPct >= 60) m *= 0.45;
      else if (wx.precipPct >= 30) m *= 0.8;
      if (wx.tempF >= 97 && hour >= 11 && hour <= 17) m *= 0.7;
      if (wx.tempF <= 40) m *= 0.6;
      if (wx.tempF >= 65 && wx.tempF <= 85 && wx.precipPct < 20) m *= 1.1;
    } else if (wx.precipPct >= 60) {
      m *= 0.9;
    }
  }
  return m;
}

// ---------- per-hour signals ----------

export interface HourSignals {
  hour: number;
  busy: number;
  topVenue: { name: string; value: number };
  dwellMin: number;
  street: number;
  cat: number;
  events: { label: string; startHour: number; endHour: number; boost: number }[];
  req: number;
  reqCount: number;
  reqVotes: number;
  reqCuisines: Cuisine[];
  competitors: { cuisine: Cuisine; name: string }[];
  wx?: WeatherHour;
  demand: number;
}

export function eventsAt(zoneId: string, ctx: Ctx, hour: number) {
  return EVENTS.filter((e) => {
    if (e.zoneId !== zoneId) return false;
    const dayOk = e.weekdays ? e.weekdays.includes(ctx.dow) && inRange(ctx.date, e.from, e.to) : inRange(ctx.date, e.from, e.to);
    return dayOk && hour >= e.startHour && hour < e.endHour;
  });
}

export function competitorsAt(zoneId: string, dow: number, hour: number) {
  const w = windowForHour(hour);
  return TRUCKS.filter((t) => t.zoneId === zoneId && t.weekdays.includes(dow) && t.windows.includes(w));
}

export function hourSignals(
  zone: Zone,
  ctx: Ctx,
  hour: number,
  opts: { mode?: CompetitionMode; cuisine?: Cuisine } = {},
): HourSignals {
  const dow = hour >= 24 ? (ctx.dow + 1) % 7 : ctx.dow;
  const h = hour % 24;
  const wx = weatherAt(ctx, hour);

  // Busyness: weighted mean of anchors, nudged toward the busiest anchor.
  let wsum = 0, busySum = 0, dwellSum = 0, dwellW = 0, maxVal = 0;
  let top = { name: zone.venues[0].name, value: 0 };
  for (const v of zone.venues) {
    const f = ctx.forecasts.get(v.id);
    const raw = f ? f.curve[dow][h] : 0;
    const val = clamp(raw * venueMultiplier(v, ctx, h, wx));
    wsum += v.weight;
    busySum += v.weight * val;
    if (val > maxVal) {
      maxVal = val;
      top = { name: v.name, value: Math.round(val) };
    }
    const dwell = f?.dwellMin ?? v.dwellMin;
    if (dwell > 0) {
      dwellSum += v.weight * val * dwell;
      dwellW += v.weight * val;
    }
  }
  const busy = clamp(0.7 * (busySum / wsum) + 0.3 * maxVal);

  // Catalysts: events + holiday + weather, neutral = 30.
  const events = eventsAt(zone.id, ctx, hour);
  const outdoorShare = share(zone, (v) => !!v.outdoor || v.archetype === "park");
  const leisureShare = share(zone, (v) => ["park", "retail", "nightlife"].includes(v.archetype));
  let cat = 30 + Math.min(60, events.reduce((a, e) => a + e.boost, 0));
  if (ctx.holiday?.kind === "leisure" && leisureShare >= 0.4) cat += 15;
  if (ctx.holiday?.kind === "closed") cat -= 10;
  if (wx) {
    if (wx.precipPct >= 60) cat -= 20 * (1 + outdoorShare);
    else if (wx.precipPct >= 30) cat -= 8;
    else if (wx.tempF >= 65 && wx.tempF <= 85) cat += 12 * (0.5 + outdoorShare);
    if (wx.tempF >= 97 || wx.tempF <= 40) cat -= 10;
  }
  cat = clamp(cat);

  // Diner requests, time-decayed (half-life 24h), window-matched.
  const win: WindowId = windowForHour(hour);
  const reqs = ctx.zoneRequests.get(zone.id) ?? [];
  let W = 0;
  const cuisineCounts = new Map<Cuisine, number>();
  for (const r of reqs) {
    const ageH = (ctx.nowMs - Date.parse(r.createdAt)) / 3_600_000;
    let w = r.votes * Math.pow(0.5, Math.max(0, ageH) / 24);
    w *= !r.window ? 0.8 : r.window === win ? 1 : 0.35;
    if (opts.cuisine) w *= r.cuisine === opts.cuisine ? 1.6 : 0.7;
    W += w;
    cuisineCounts.set(r.cuisine, (cuisineCounts.get(r.cuisine) ?? 0) + r.votes);
  }
  const req = clamp(100 * (1 - Math.exp(-W / 6)));
  const reqCuisines = [...cuisineCounts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);

  const street = STREET.get(zone.id)!.score;
  const comps = competitorsAt(zone.id, dow, hour);

  let demand = 0.42 * busy + 0.18 * street + 0.22 * cat + 0.18 * req;
  const n = comps.length;
  const mode = opts.mode ?? "balanced";
  if (mode === "gap") demand *= Math.max(0.6, 1 - 0.08 * n);
  else if (mode === "balanced") demand *= Math.max(0.75, 1 - 0.035 * n);
  else demand *= 1 + 0.03 * Math.min(n, 3);

  return {
    hour,
    busy: Math.round(busy),
    topVenue: top,
    dwellMin: dwellW > 0 ? Math.round(dwellSum / dwellW) : 20,
    street,
    cat: Math.round(cat),
    events: events.map((e) => ({ label: e.label, startHour: e.startHour, endHour: e.endHour, boost: e.boost })),
    req: Math.round(req),
    reqCount: reqs.length,
    reqVotes: reqs.reduce((a, r) => a + r.votes, 0),
    reqCuisines,
    competitors: comps.map((c) => ({ cuisine: c.cuisine, name: c.name })),
    wx,
    demand: clamp(demand),
  };
}

// ---------- explanation ----------

export function buildReasons(
  zone: Zone,
  ctx: Ctx,
  peak: HourSignals,
  windowSignals: HourSignals[],
  extra: Reason[] = [],
): { reasons: Reason[]; warnings: string[] } {
  const r: Reason[] = [...extra];
  const street = STREET.get(zone.id)!;

  if (peak.topVenue.value >= 35) {
    r.push({
      icon: "📈",
      text: `${peak.topVenue.name} peak around ${fmtHour(peak.hour)} — busyness ${peak.topVenue.value}/100`,
      strength: peak.topVenue.value,
    });
  }

  const c = street.best;
  r.push({
    icon: "🚶",
    text:
      c.type === "pedestrian"
        ? `Walkable ${c.name} — foot traffic concentrates here`
        : c.intersectionLegs >= 4
          ? `${c.intersectionLegs}-way junction at ${c.name} — high visibility`
          : c.type === "secondary"
            ? `Walkable secondary street: ${c.name}`
            : `Visible frontage on ${c.name}`,
    strength: street.score * 0.72,
  });

  const seen = new Set<string>();
  for (const s of windowSignals) {
    for (const e of s.events) {
      if (seen.has(e.label)) continue;
      seen.add(e.label);
      r.push({ icon: "🎉", text: `${e.label} · ${fmtRange(e.startHour, e.endHour)}`, strength: 55 + e.boost });
    }
  }

  if (peak.reqCount > 0) {
    const crave = peak.reqCuisines.slice(0, 3).map(cuisineEmoji).join(" ");
    r.push({
      icon: "🙋",
      text: `${peak.reqCount} diner request${peak.reqCount === 1 ? "" : "s"} (${peak.reqVotes} votes) nearby · craving ${crave}`,
      strength: 40 + peak.req * 0.6,
    });
  }

  const outdoorShare = share(zone, (v) => !!v.outdoor || v.archetype === "park");
  if (peak.wx && peak.wx.tempF >= 65 && peak.wx.tempF <= 85 && peak.wx.precipPct < 20 && outdoorShare >= 0.3) {
    r.push({ icon: describeWeather(peak.wx.code).icon, text: `${peak.wx.tempF}°F & dry — patio weather`, strength: 58 });
  }

  if (ctx.holiday?.kind === "leisure" && share(zone, (v) => ["park", "retail", "nightlife"].includes(v.archetype)) >= 0.4) {
    r.push({ icon: "🗓️", text: `${ctx.holiday.name}: people off work and out`, strength: 60 });
  }

  if (peak.competitors.length === 0 && peak.busy >= 45) {
    r.push({ icon: "🟢", text: "No other trucks here this window — open gap", strength: 50 });
  }

  r.sort((a, b) => b.strength - a.strength);

  const warnings: string[] = [];
  if (peak.wx && peak.wx.precipPct >= 50) warnings.push(`🌧️ ${peak.wx.precipPct}% chance of rain at peak`);
  if (peak.wx && peak.wx.tempF >= 97) warnings.push(`🥵 ${peak.wx.tempF}°F — expect thinner midday crowds`);
  if (ctx.campusBreak && share(zone, (v) => v.archetype === "campus") >= 0.25)
    warnings.push(`🎓 ${ctx.campusBreak} — student traffic down`);
  if (ctx.holiday && ctx.holiday.kind !== "leisure" && share(zone, (v) => v.archetype === "office") >= 0.35)
    warnings.push(`🏢 ${ctx.holiday.name} — offices quiet`);
  if (ctx.holiday?.kind === "closed") warnings.push(`🎄 ${ctx.holiday.name} — many businesses closed`);
  if (peak.competitors.length >= 2) warnings.push(`🚚 ${peak.competitors.length} trucks already parked here`);

  return { reasons: r.slice(0, 3), warnings };
}

// ---------- window scoring ----------

export function bestBlock(sigs: HourSignals[], len: number, val: (s: HourSignals) => number = (s) => s.demand) {
  const L = Math.max(1, Math.min(len, sigs.length));
  let bestI = 0, bestV = -Infinity;
  for (let i = 0; i + L <= sigs.length; i++) {
    const v = sigs.slice(i, i + L).reduce((a, s) => a + val(s), 0) / L;
    if (v > bestV) {
      bestV = v;
      bestI = i;
    }
  }
  return { start: sigs[bestI].hour, end: sigs[bestI].hour + L, avg: bestV, slice: sigs.slice(bestI, bestI + L) };
}

export function scoreZoneWindow(zone: Zone, ctx: Ctx, hours: number[], mode: CompetitionMode): ScoredZone {
  const sigs = hours.map((h) => hourSignals(zone, ctx, h, { mode }));
  const max = Math.max(...sigs.map((s) => s.demand));
  const mean = sigs.reduce((a, s) => a + s.demand, 0) / sigs.length;
  const score = Math.round(0.6 * max + 0.4 * mean);

  const block = bestBlock(sigs, 2);
  const peak = block.slice.reduce((a, b) => (b.demand > a.demand ? b : a));
  const { reasons, warnings } = buildReasons(zone, ctx, peak, sigs);

  return {
    id: zone.id,
    name: zone.name,
    lat: zone.lat,
    lng: zone.lng,
    radiusM: zone.radiusM,
    score,
    signals: {
      busyness: Math.max(...sigs.map((s) => s.busy)),
      street: peak.street,
      catalysts: Math.max(...sigs.map((s) => s.cat)),
      requests: peak.req,
    },
    peak: { start: block.start, end: block.end, label: fmtRange(block.start, block.end) },
    dwellMin: peak.dwellMin,
    reasons,
    warnings,
    competitors: peak.competitors.length,
    competitorCuisines: peak.competitors.map((c) => c.cuisine),
    requestCount: peak.reqCount,
    topCuisines: peak.reqCuisines.slice(0, 3),
    events: [...new Set(sigs.flatMap((s) => s.events.map((e) => e.label)))],
    hourly: sigs.map((s) => ({ hour: s.hour, score: Math.round(s.demand) })),
    dataSource: zone.venues.some((v) => ctx.forecasts.get(v.id)?.source === "besttime") ? "besttime" : "baseline",
  };
}

export async function scoreCity(date: string, windowId: WindowId, mode: CompetitionMode): Promise<ZonesResponse> {
  const shared = await loadShared();
  const ctx = makeCtx(shared, date);
  const win = windowById(windowId);
  const zones = ZONES.map((z) => scoreZoneWindow(z, ctx, win.hours, mode)).sort((a, b) => b.score - a.score);

  // Window-level weather summary.
  const wxs = win.hours.map((h) => weatherAt(ctx, h)).filter(Boolean) as WeatherHour[];
  const weather = wxs.length
    ? (() => {
        const mid = wxs[Math.floor(wxs.length / 2)];
        const d = describeWeather(mid.code);
        return {
          available: true,
          label: d.label,
          icon: d.icon,
          tempF: Math.round(wxs.reduce((a, w) => a + w.tempF, 0) / wxs.length),
          precipPct: Math.max(...wxs.map((w) => w.precipPct)),
        };
      })()
    : { available: false, label: "Forecast unavailable", icon: "🌡️" };

  const notes: string[] = [];
  if (ctx.campusBreak) notes.push(ctx.campusBreak);
  const dows = win.hours.map((h) => (h >= 24 ? (ctx.dow + 1) % 7 : ctx.dow));
  const trucks = TRUCKS.filter((t) => win.hours.some((h, i) => t.weekdays.includes(dows[i]) && t.windows.includes(windowForHour(h))));

  return {
    date,
    window: win.id,
    generatedAt: new Date().toISOString(),
    weather,
    holiday: ctx.holiday?.name,
    notes,
    zones,
    requests: shared.requests,
    trucks,
  };
}

// ---------- personal history ----------

const TIER_VAL = { slow: 0, steady: 0.5, soldout: 1 } as const;

export function historyByZone(history: ShiftLog[] = []) {
  const m = new Map<string, { n: number; sum: number; soldout: number; slow: number }>();
  for (const s of history) {
    const e = m.get(s.zoneId) ?? { n: 0, sum: 0, soldout: 0, slow: 0 };
    e.n++;
    e.sum += TIER_VAL[s.tier] ?? 0.5;
    if (s.tier === "soldout") e.soldout++;
    if (s.tier === "slow") e.slow++;
    m.set(s.zoneId, e);
  }
  return m;
}
