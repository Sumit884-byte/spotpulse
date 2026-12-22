/**
 * Relative hourly busyness (0–100) per anchor venue, as a 7×24 week matrix [dow][hour].
 *
 * Source priority:
 *   1. Cached BestTime forecast (if BESTTIME_API_KEY_PRIVATE is set and the venue has `besttime`)
 *   2. Synthetic archetype baseline (deterministic, free)
 *
 * Budget strategy: forecasts are weekly patterns, so a venue is fetched at most once per
 * BESTTIME_TTL_DAYS (default 7) and never more than BESTTIME_MONTHLY_CALL_BUDGET times a month
 * across all venues. When the budget is spent we serve the stale forecast or the baseline.
 */
import type { AnchorVenue, Archetype } from "../types";
import { cached, cacheGet, cacheSet, DAY } from "./cache";

export type WeekCurve = number[][]; // [dow 0=Mon][hour 0..23]

export interface VenueForecast {
  curve: WeekCurve;
  dwellMin: number;
  source: "besttime" | "baseline";
  fetchedAt: string;
}

const API_KEY = process.env.BESTTIME_API_KEY_PRIVATE;
const TTL_DAYS = Number(process.env.BESTTIME_TTL_DAYS || 7);
const MONTHLY_BUDGET = Number(process.env.BESTTIME_MONTHLY_CALL_BUDGET || 60);

export const besttimeEnabled = Boolean(API_KEY);

// ---------- synthetic baseline ----------

type Peak = [mu: number, amp: number, sigma: number];
const PROFILES: Record<Archetype, { base: number; peaks: Peak[]; weekendPeaks?: Peak[]; day: number[] }> = {
  office: { base: 4, peaks: [[8.5, 38, 1.1], [12.4, 95, 1.2], [17.3, 48, 1.1]], day: [0.85, 1, 1, 0.95, 0.75, 0.2, 0.14] },
  nightlife: { base: 6, peaks: [[22.8, 100, 2.0], [18.5, 35, 1.4], [13, 18, 1.5]], day: [0.35, 0.4, 0.55, 0.8, 1, 1, 0.6] },
  campus: { base: 6, peaks: [[12.5, 90, 2.4], [18.5, 38, 1.5], [21.5, 24, 1.5]], day: [1, 1, 1, 0.95, 0.75, 0.3, 0.35] },
  park: { base: 3, peaks: [[14, 72, 3], [18.7, 45, 1.3], [8, 25, 1.2]], day: [0.5, 0.5, 0.55, 0.6, 0.75, 1, 1] },
  retail: { base: 4, peaks: [[13.8, 70, 2.6], [19, 55, 1.8]], day: [0.6, 0.6, 0.65, 0.75, 0.9, 1, 0.9] },
  hospital: { base: 28, peaks: [[12.5, 55, 1.4], [18, 35, 1.4], [7.5, 30, 1]], day: [1, 1, 1, 1, 0.95, 0.8, 0.75] },
  residential: {
    base: 6,
    peaks: [[8, 40, 1.1], [18.7, 65, 1.6]],
    weekendPeaks: [[11.5, 60, 1.8], [18.7, 55, 1.8]],
    day: [0.9, 0.9, 0.9, 0.9, 0.95, 1, 1],
  },
  transit: { base: 5, peaks: [[8, 85, 1], [17.5, 90, 1.2], [12.5, 35, 1.5]], day: [1, 1, 1, 1, 0.9, 0.4, 0.35] },
};

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

export function baselineCurve(v: AnchorVenue): WeekCurve {
  const p = PROFILES[v.archetype];
  const jitter = 0.92 + hash(v.id) * 0.16; // ±8% so neighbouring venues differ
  const shift = (hash(v.id + "s") - 0.5) * 0.6; // ±18 min peak shift
  return Array.from({ length: 7 }, (_, dow) => {
    const peaks = dow >= 5 && p.weekendPeaks ? p.weekendPeaks : p.peaks;
    return Array.from({ length: 24 }, (_, h) => {
      let val = p.base;
      for (const [mu, amp, sigma] of peaks) {
        const d0 = Math.abs(h - (mu + shift));
        const d = Math.min(d0, 24 - d0); // wrap past midnight
        val += amp * Math.exp(-(d * d) / (2 * sigma * sigma));
      }
      return Math.round(Math.min(100, val * p.day[dow] * jitter));
    });
  });
}

// ---------- BestTime ----------

interface BestTimeResponse {
  status: string;
  analysis?: { day_info: { day_int: number }; day_raw: number[] }[];
  venue_info?: { venue_dwell_time_avg?: number };
  message?: string;
}

function monthKey() {
  return `besttime:calls:${new Date().toISOString().slice(0, 7)}`;
}

export async function besttimeUsage() {
  const hit = await cacheGet<number>(monthKey());
  return { used: hit?.value ?? 0, budget: MONTHLY_BUDGET };
}

async function consumeBudget(): Promise<boolean> {
  const { used } = await besttimeUsage();
  if (used >= MONTHLY_BUDGET) return false;
  await cacheSet(monthKey(), used + 1, 40 * DAY);
  return true;
}

async function fetchBestTime(v: AnchorVenue): Promise<VenueForecast | null> {
  if (!API_KEY || !v.besttime) return null;
  if (!(await consumeBudget())) {
    console.warn(`[besttime] monthly budget reached; using fallback for ${v.id}`);
    return null;
  }
  const params = new URLSearchParams({
    api_key_private: API_KEY,
    venue_name: v.besttime.name,
    venue_address: v.besttime.address,
  });
  const res = await fetch(`https://besttime.app/api/v1/forecasts?${params}`, { method: "POST", cache: "no-store" });
  const json = (await res.json()) as BestTimeResponse;
  if (json.status !== "OK" || !json.analysis) {
    console.warn(`[besttime] ${v.id}: ${json.message ?? res.status}`);
    return null;
  }
  const curve: WeekCurve = Array.from({ length: 7 }, () => new Array(24).fill(0));
  for (const day of json.analysis) {
    // day_raw is 24 values starting at 6 AM
    day.day_raw.forEach((val, i) => {
      curve[day.day_info.day_int][(i + 6) % 24] = val;
    });
  }
  return {
    curve,
    dwellMin: json.venue_info?.venue_dwell_time_avg ?? v.dwellMin,
    source: "besttime",
    fetchedAt: new Date().toISOString(),
  };
}

/** Cache-first forecast for one venue. */
export async function getVenueForecast(v: AnchorVenue, opts: { force?: boolean } = {}): Promise<VenueForecast> {
  const baseline = (): VenueForecast => ({
    curve: baselineCurve(v),
    dwellMin: v.dwellMin,
    source: "baseline",
    fetchedAt: new Date().toISOString(),
  });

  if (!besttimeEnabled || !v.besttime) {
    // Baselines are cheap but cache them in memory anyway (no DB writes).
    return cached(`baseline:${v.id}`, 7 * DAY, async () => baseline(), { persist: false });
  }

  return cached(
    `besttime:${v.id}`,
    TTL_DAYS * DAY,
    async () => {
      try {
        return (await fetchBestTime(v)) ?? baseline();
      } catch (e) {
        console.warn(`[besttime] ${v.id} failed:`, (e as Error).message);
        return baseline();
      }
    },
    { force: opts.force },
  );
}
