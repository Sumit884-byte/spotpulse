/**
 * "Where should I park?" — ranks zones (and days, in week mode) for a specific vendor.
 *
 * For each candidate zone within the travel radius and each operating hour:
 *   hourly = demand(cuisine-weighted requests, competition mode)
 *            × cuisine affinity (archetype mix × time-of-day fit)
 *            × same-cuisine competitor penalty
 * Then pick the best contiguous block (≤3h), add the vendor's own history, subtract a small
 * distance cost, and return the top results.
 */
import type { Archetype, Cuisine, PlanInput, PlanResult, Reason, Zone } from "../types";
import { ZONES } from "../city";
import { cuisineEmoji } from "../constants";
import { addDays, cityNow, dayLabel, fmtRange } from "../time";
import { bestBlock, buildReasons, distanceKm, historyByZone, hourSignals, loadShared, makeCtx, type HourSignals } from "./scoring";

const ARCH_AFF: Record<Cuisine, Partial<Record<Archetype, number>>> = {
  coffee: { office: 1.25, campus: 1.2, transit: 1.3, hospital: 1.15, park: 0.9, nightlife: 0.5 },
  tacos: { nightlife: 1.3, campus: 1.1, hospital: 0.9, retail: 0.95 },
  burgers: { nightlife: 1.2, park: 1.1, campus: 1.1, office: 0.95 },
  bbq: { park: 1.25, office: 1.05, retail: 1.05, nightlife: 0.9, hospital: 0.9 },
  asian: { office: 1.15, campus: 1.2, retail: 1.05 },
  pizza: { nightlife: 1.3, campus: 1.2, residential: 1.05, office: 0.9 },
  dessert: { park: 1.3, retail: 1.25, nightlife: 1.05, office: 0.8, hospital: 0.85 },
  vegan: { campus: 1.25, residential: 1.15, park: 1.1, office: 1.05, nightlife: 0.8 },
  sandwiches: { office: 1.3, hospital: 1.2, transit: 1.15, campus: 1.05, nightlife: 0.7 },
};

function hourAff(c: Cuisine, hour: number) {
  const h = hour % 24;
  const morning = h >= 5 && h < 11, lunch = h >= 11 && h < 14, aft = h >= 14 && h < 17, eve = h >= 17 && h < 21;
  const late = !morning && !lunch && !aft && !eve;
  switch (c) {
    case "coffee": return morning ? 1.35 : lunch ? 1 : aft ? 1.05 : eve ? 0.65 : 0.35;
    case "tacos": return morning ? 1.05 : late ? 1.25 : 1;
    case "burgers": return morning ? 0.55 : late ? 1.15 : 1;
    case "bbq": return morning ? 0.5 : lunch ? 1.2 : eve ? 1.1 : late ? 0.7 : 0.9;
    case "asian": return morning ? 0.55 : 1;
    case "pizza": return morning ? 0.4 : late ? 1.3 : 1;
    case "dessert": return morning ? 0.5 : aft || eve ? 1.2 : 0.95;
    case "vegan": return morning ? 0.8 : late ? 0.8 : 1;
    case "sandwiches": return lunch ? 1.25 : late ? 0.5 : morning ? 0.9 : 1;
  }
}

function zoneAff(z: Zone, c: Cuisine) {
  const tot = z.venues.reduce((a, v) => a + v.weight, 0);
  return z.venues.reduce((a, v) => a + v.weight * (ARCH_AFF[c][v.archetype] ?? 1), 0) / tot;
}

export async function planSpots(input: PlanInput): Promise<{ results: PlanResult[]; considered: number }> {
  const now = cityNow();
  const startDate = input.date ?? now.date;
  const dates = input.scope === "week" ? Array.from({ length: 7 }, (_, i) => addDays(startDate, i)) : [startDate];
  const hours: number[] = [];
  for (let h = input.startHour; h < input.endHour; h++) hours.push(h);
  if (!hours.length) return { results: [], considered: 0 };

  const shared = await loadShared();
  const hist = historyByZone(input.history);
  const candidates = ZONES.map((z) => ({ z, d: distanceKm(input.origin, z) })).filter((c) => c.d <= input.radiusKm);

  type Cand = { z: Zone; d: number; date: string; value: number; block: ReturnType<typeof bestBlock>; sigs: HourSignals[]; sameCuisine: number; extra: Reason[] };
  const all: Cand[] = [];

  for (const date of dates) {
    const ctx = makeCtx(shared, date);
    // Skip hours already past today.
    const usable = date === now.date ? hours.filter((h) => h >= now.hour) : hours;
    if (!usable.length) continue;

    for (const { z, d } of candidates) {
      const aff = zoneAff(z, input.cuisine);
      const sigs = usable.map((h) => hourSignals(z, ctx, h, { mode: input.competition, cuisine: input.cuisine }));
      const val = (s: HourSignals) => {
        const same = s.competitors.filter((c) => c.cuisine === input.cuisine).length;
        return s.demand * aff * hourAff(input.cuisine, s.hour) * Math.max(0.55, 1 - 0.12 * same);
      };
      const block = bestBlock(sigs, 3, val);
      const sameCuisine = Math.max(...block.slice.map((s) => s.competitors.filter((c) => c.cuisine === input.cuisine).length));

      const extra: Reason[] = [];
      let histAdj = 0;
      const h = hist.get(z.id);
      if (h) {
        const avg = h.sum / h.n;
        histAdj = (avg - 0.5) * 24 * Math.min(1, h.n / 3);
        if (h.soldout > 0) extra.push({ icon: "⭐", text: `You sold out here ${h.soldout}× before`, strength: 72 + h.soldout * 4 });
        else if (avg >= 0.5) extra.push({ icon: "⭐", text: `Steady sales here in ${h.n} past shift${h.n > 1 ? "s" : ""}`, strength: 56 });
      }
      const affText = aff >= 1.12 ? { icon: cuisineEmoji(input.cuisine), text: `Crowd mix here favors ${input.cuisine}`, strength: 45 + aff * 10 } : null;
      if (affText) extra.push(affText);

      const value = block.avg + histAdj - Math.max(0, d - 2) * 0.6;
      all.push({ z, d, date, value, block, sigs, sameCuisine, extra });
    }
  }

  // One result per zone (best day), top 5.
  const bestPerZone = new Map<string, Cand>();
  for (const c of all) {
    const cur = bestPerZone.get(c.z.id);
    if (!cur || c.value > cur.value) bestPerZone.set(c.z.id, c);
  }
  const ranked = [...bestPerZone.values()].sort((a, b) => b.value - a.value).slice(0, 5);

  const results = ranked.map((c, i): PlanResult => {
    const ctx = makeCtx(shared, c.date);
    const peak = c.block.slice.reduce((a, b) => (b.demand > a.demand ? b : a));
    const { reasons, warnings } = buildReasons(c.z, ctx, peak, c.block.slice, c.extra);
    if (c.sameCuisine > 0) warnings.unshift(`🚚 ${c.sameCuisine} other ${c.sameCuisine === 1 ? "truck" : "trucks"} selling ${input.cuisine} here`);
    return {
      rank: i + 1,
      zoneId: c.z.id,
      name: c.z.name,
      lat: c.z.lat,
      lng: c.z.lng,
      date: c.date,
      dayLabel: dayLabel(c.date, now.date),
      score: Math.round(Math.max(0, Math.min(100, c.value))),
      peak: { start: c.block.start, end: c.block.end, label: fmtRange(c.block.start, c.block.end) },
      dwellMin: peak.dwellMin,
      distanceKm: Math.round(c.d * 10) / 10,
      driveMin: Math.max(3, Math.round((c.d / 28) * 60 + 3)),
      sameCuisineTrucks: c.sameCuisine,
      reasons,
      warnings,
      navigateUrl: `https://www.google.com/maps/dir/?api=1&destination=${c.z.lat},${c.z.lng}&travelmode=driving`,
    };
  });

  return { results, considered: candidates.length * dates.length };
}
