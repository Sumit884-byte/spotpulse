/**
 * Cache-first layer. Two tiers:
 *  1. in-process memory (survives hot reloads via globalThis)
 *  2. Supabase `api_cache` table (survives deploys / shared across instances), when configured
 *
 * Every external API call (BestTime, weather) goes through `cached()`, so a forecast is
 * fetched at most once per TTL no matter how many vendors open the map.
 */
import { sbSelect, sbUpsert, supabaseEnabled } from "./supabase";

type Entry = { value: unknown; expiresAt: number; storedAt: number };

const g = globalThis as unknown as { __spCache?: Map<string, Entry>; __spInflight?: Map<string, Promise<unknown>> };
const mem = (g.__spCache ??= new Map());
const inflight = (g.__spInflight ??= new Map());

export async function cacheGet<T>(key: string): Promise<{ value: T; storedAt: number } | null> {
  const m = mem.get(key);
  if (m && m.expiresAt > Date.now()) return { value: m.value as T, storedAt: m.storedAt };
  if (supabaseEnabled) {
    try {
      const rows = await sbSelect<{ value: T; expires_at: string; stored_at: string }>(
        "api_cache",
        `key=eq.${encodeURIComponent(key)}&select=value,expires_at,stored_at`,
      );
      const row = rows[0];
      if (row && Date.parse(row.expires_at) > Date.now()) {
        const storedAt = Date.parse(row.stored_at);
        mem.set(key, { value: row.value, expiresAt: Date.parse(row.expires_at), storedAt });
        return { value: row.value, storedAt };
      }
    } catch (e) {
      console.warn("[cache] supabase read failed, continuing with memory only:", (e as Error).message);
    }
  }
  return null;
}

export async function cacheSet<T>(key: string, value: T, ttlMs: number, persist = true) {
  const now = Date.now();
  mem.set(key, { value, expiresAt: now + ttlMs, storedAt: now });
  if (persist && supabaseEnabled) {
    try {
      await sbUpsert(
        "api_cache",
        { key, value, expires_at: new Date(now + ttlMs).toISOString(), stored_at: new Date(now).toISOString() },
        "key",
      );
    } catch (e) {
      console.warn("[cache] supabase write failed:", (e as Error).message);
    }
  }
}

/** Get-or-compute with request coalescing (concurrent callers share one fetch). */
export async function cached<T>(
  key: string,
  ttlMs: number,
  fn: () => Promise<T>,
  opts: { persist?: boolean; force?: boolean } = {},
): Promise<T> {
  if (!opts.force) {
    const hit = await cacheGet<T>(key);
    if (hit) return hit.value;
  }
  const running = inflight.get(key);
  if (running) return running as Promise<T>;
  const p = (async () => {
    try {
      const value = await fn();
      await cacheSet(key, value, ttlMs, opts.persist ?? true);
      return value;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
