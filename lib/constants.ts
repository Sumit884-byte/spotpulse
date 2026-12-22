import type { Cuisine, SalesTier, WindowId, CompetitionMode } from "./types";

export const CITY = {
  name: "Austin, TX",
  center: { lat: 30.2712, lng: -97.7437 },
  tz: "America/Chicago",
};

export const WINDOWS: { id: WindowId; label: string; range: string; hours: number[] }[] = [
  { id: "breakfast", label: "Breakfast", range: "7–10 AM", hours: [7, 8, 9] },
  { id: "lunch", label: "Lunch", range: "11 AM–2 PM", hours: [11, 12, 13] },
  { id: "afternoon", label: "Afternoon", range: "2–5 PM", hours: [14, 15, 16] },
  { id: "evening", label: "Evening", range: "5–9 PM", hours: [17, 18, 19, 20] },
  { id: "latenight", label: "Late Night", range: "9 PM–1 AM", hours: [21, 22, 23, 24] },
];

export function windowById(id: string) {
  return WINDOWS.find((w) => w.id === id) ?? WINDOWS[1];
}

export function windowForHour(hour: number): WindowId {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 11) return "breakfast";
  if (h >= 11 && h < 14) return "lunch";
  if (h >= 14 && h < 17) return "afternoon";
  if (h >= 17 && h < 21) return "evening";
  return "latenight";
}

export const CUISINES: { id: Cuisine; label: string; emoji: string }[] = [
  { id: "tacos", label: "Tacos", emoji: "🌮" },
  { id: "burgers", label: "Burgers", emoji: "🍔" },
  { id: "coffee", label: "Coffee", emoji: "☕" },
  { id: "bbq", label: "BBQ", emoji: "🍖" },
  { id: "asian", label: "Asian", emoji: "🍜" },
  { id: "pizza", label: "Pizza", emoji: "🍕" },
  { id: "dessert", label: "Dessert", emoji: "🍦" },
  { id: "vegan", label: "Vegan", emoji: "🥗" },
  { id: "sandwiches", label: "Sandwiches", emoji: "🥪" },
];

export const CUISINE_IDS = CUISINES.map((c) => c.id);

export function cuisineEmoji(c: Cuisine) {
  return CUISINES.find((x) => x.id === c)?.emoji ?? "🍽️";
}

export const TIERS: { id: SalesTier; label: string; emoji: string; value: number; color: string }[] = [
  { id: "slow", label: "Slow", emoji: "🐢", value: 0, color: "#5b6cff" },
  { id: "steady", label: "Steady", emoji: "👍", value: 0.5, color: "#ffd60a" },
  { id: "soldout", label: "Sold Out", emoji: "🔥", value: 1, color: "#ff3b30" },
];

export const COMPETITION_MODES: { id: CompetitionMode; label: string; hint: string }[] = [
  { id: "gap", label: "Low competition", hint: "Avoid other trucks" },
  { id: "balanced", label: "Balanced", hint: "Default" },
  { id: "cluster", label: "Near clusters", hint: "Food-truck destinations" },
];

/** Stepped heat scale: readable in sunlight, colour-blind-friendly ordering by lightness. */
export function scoreColor(score: number) {
  if (score >= 80) return "#ff3b30";
  if (score >= 65) return "#ff8a00";
  if (score >= 50) return "#ffd60a";
  if (score >= 35) return "#32d7ff";
  return "#5b6cff";
}

export function scoreTextColor(score: number) {
  return score >= 35 && score < 65 ? "#0a0a0a" : "#ffffff";
}

export function scoreLabel(score: number) {
  if (score >= 80) return "Hot";
  if (score >= 65) return "Strong";
  if (score >= 50) return "Good";
  if (score >= 35) return "Fair";
  return "Quiet";
}
