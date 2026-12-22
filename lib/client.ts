"use client";

import { useCallback, useEffect, useState } from "react";
import type { CompetitionMode, Cuisine, ShiftLog } from "./types";

export interface VendorProfile {
  cuisine: Cuisine;
  startHour: number;
  endHour: number;
  radiusKm: number;
  competition: CompetitionMode;
}

export const DEFAULT_PROFILE: VendorProfile = {
  cuisine: "tacos",
  startHour: 11,
  endHour: 14,
  radiusKm: 10,
  competition: "balanced",
};

const KEYS = { profile: "sp.profile", shifts: "sp.shifts", vendorId: "sp.vendorId", voted: "sp.voted" };

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const isObj = (x: unknown) => !!x && typeof x === "object" && !Array.isArray(x);
    // Merge objects with defaults so new profile fields get sane values.
    return isObj(fallback) && isObj(parsed) ? ({ ...fallback, ...parsed } as T) : (parsed as T);
  } catch {
    return fallback;
  }
}

/** localStorage-backed state that hydrates after mount (avoids SSR mismatch). */
export function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(fallback);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setValue(read(key, fallback));
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback(
    (v: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const next = typeof v === "function" ? (v as (p: T) => T)(prev) : v;
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [key],
  );
  return [value, set, ready] as const;
}

export const useProfile = () => useStored<VendorProfile>(KEYS.profile, DEFAULT_PROFILE);
export const useShifts = () => useStored<ShiftLog[]>(KEYS.shifts, []);
export const useVoted = () => useStored<string[]>(KEYS.voted, []);

export function getVendorId() {
  let id = localStorage.getItem(KEYS.vendorId);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEYS.vendorId, id);
  }
  return id;
}

export function getPosition(timeoutMs = 8000): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("Location not available"));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => reject(new Error(e.message || "Location denied")),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
}

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function navUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}

/** True while the media query matches (false during SSR and the first client render). */
export function useMediaQuery(query: string) {
  const [match, setMatch] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [query]);
  return match;
}
