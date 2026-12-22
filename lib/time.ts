import { CITY } from "./constants";

export const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Current date / hour in the city's timezone. dow: 0 = Monday. */
export function cityNow(d: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CITY.tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "0";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  let hour = parseInt(get("hour"), 10);
  if (hour === 24) hour = 0;
  return { date, hour, dow: dowOf(date) };
}

export function dowOf(date: string) {
  const d = new Date(date + "T12:00:00Z").getUTCDay();
  return (d + 6) % 7;
}

export function addDays(date: string, n: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function isValidDate(s: string | null | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T12:00:00Z"));
}

export function fmtHour(h: number) {
  const x = ((h % 24) + 24) % 24;
  const ampm = x < 12 ? "AM" : "PM";
  const hh = x % 12 === 0 ? 12 : x % 12;
  return `${hh} ${ampm}`;
}

export function fmtRange(a: number, b: number) {
  const A = fmtHour(a);
  const B = fmtHour(b);
  const [an, ap] = A.split(" ");
  const [bn, bp] = B.split(" ");
  return ap === bp ? `${an}–${bn} ${bp}` : `${A}–${B}`;
}

export function dayLabel(date: string, today: string) {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  const d = new Date(date + "T12:00:00Z");
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

export function inRange(date: string, from?: string, to?: string) {
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}
