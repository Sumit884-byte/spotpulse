/**
 * Hourly weather from Open-Meteo (free, no key). One request covers 16 days for the whole
 * city and is cached for an hour.
 */
import { CITY } from "../constants";
import { cached, HOUR } from "./cache";

export interface WeatherHour {
  tempF: number;
  precipPct: number;
  code: number;
}

export type WeatherByDate = Record<string, WeatherHour[]>;

export async function getWeather(): Promise<WeatherByDate | null> {
  try {
    return await cached(
      "weather:open-meteo",
      HOUR,
      async () => {
        const url =
          `https://api.open-meteo.com/v1/forecast?latitude=${CITY.center.lat}&longitude=${CITY.center.lng}` +
          `&hourly=temperature_2m,precipitation_probability,weather_code&temperature_unit=fahrenheit` +
          `&timezone=${encodeURIComponent(CITY.tz)}&forecast_days=16`;
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 4000);
        const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
        clearTimeout(t);
        if (!res.ok) throw new Error(`open-meteo ${res.status}`);
        const j = (await res.json()) as {
          hourly: { time: string[]; temperature_2m: number[]; precipitation_probability: (number | null)[]; weather_code: number[] };
        };
        const out: WeatherByDate = {};
        j.hourly.time.forEach((t, i) => {
          const date = t.slice(0, 10);
          const hour = parseInt(t.slice(11, 13), 10);
          (out[date] ??= [])[hour] = {
            tempF: Math.round(j.hourly.temperature_2m[i]),
            precipPct: j.hourly.precipitation_probability[i] ?? 0,
            code: j.hourly.weather_code[i],
          };
        });
        return out;
      },
      { persist: true },
    );
  } catch (e) {
    console.warn("[weather] unavailable:", (e as Error).message);
    return null;
  }
}

export function describeWeather(code: number): { label: string; icon: string } {
  if (code === 0) return { label: "Clear", icon: "☀️" };
  if (code <= 2) return { label: "Partly cloudy", icon: "⛅" };
  if (code === 3) return { label: "Overcast", icon: "☁️" };
  if (code === 45 || code === 48) return { label: "Fog", icon: "🌫️" };
  if (code >= 51 && code <= 67) return { label: "Rain", icon: "🌧️" };
  if (code >= 71 && code <= 77) return { label: "Snow", icon: "❄️" };
  if (code >= 80 && code <= 82) return { label: "Showers", icon: "🌦️" };
  if (code >= 95) return { label: "Storms", icon: "⛈️" };
  return { label: "Mixed", icon: "🌤️" };
}
