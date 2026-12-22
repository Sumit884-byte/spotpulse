"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import { CITY } from "@/lib/constants";

// Free dark basemap (Esri Dark Gray Canvas + labels). Override with any XYZ provider
// (e.g. Mapbox, MapTiler, Stadia) via NEXT_PUBLIC_TILE_URL / NEXT_PUBLIC_TILE_ATTRIBUTION.
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas";
const TILE_URL = process.env.NEXT_PUBLIC_TILE_URL || `${ESRI}/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`;
const TILE_LABELS = process.env.NEXT_PUBLIC_TILE_URL ? null : `${ESRI}/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`;
const TILE_ATTR =
  process.env.NEXT_PUBLIC_TILE_ATTRIBUTION ||
  'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export function BaseMap({
  children,
  center = [CITY.center.lat, CITY.center.lng],
  zoom = 13,
  className = "h-full w-full",
}: {
  children?: React.ReactNode;
  center?: [number, number];
  zoom?: number;
  className?: string;
}) {
  return (
    <MapContainer center={center} zoom={zoom} zoomControl={false} className={className} attributionControl>
      <TileLayer url={TILE_URL} attribution={TILE_ATTR} maxZoom={19} maxNativeZoom={TILE_LABELS ? 16 : 19} />
      {TILE_LABELS && <TileLayer url={TILE_LABELS} maxZoom={19} maxNativeZoom={16} />}
      {children}
    </MapContainer>
  );
}

/**
 * Fly to a point. offsetY (0–0.5) shifts it upward so it isn't hidden under a bottom sheet;
 * offsetX shifts it sideways (negative = toward the right) to clear a side panel.
 */
export function FlyTo({
  target,
  zoom,
  offsetY = 0,
  offsetX = 0,
}: {
  target: { lat: number; lng: number } | null;
  zoom?: number;
  offsetY?: number;
  offsetX?: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (!target) return;
    const z = zoom ?? Math.max(map.getZoom(), 14);
    const size = map.getSize();
    const pt = map.project([target.lat, target.lng], z).add([size.x * offsetX, size.y * offsetY]);
    map.flyTo(map.unproject(pt, z), z, { duration: 0.6 });
  }, [target?.lat, target?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Pan the initial view by `px` pixels so the city centre sits in the part of the map no panel covers. */
export function ShiftView({ px }: { px: number }) {
  const map = useMap();
  useEffect(() => {
    if (px) map.panBy([px, 0], { animate: false });
  }, [px]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export function FitTo({ points }: { points: { lat: number; lng: number }[] }) {
  const map = useMap();
  const key = points.map((p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`).join("|");
  useEffect(() => {
    if (points.length === 1) map.setView([points[0].lat, points[0].lng], 14);
    else if (points.length > 1) map.fitBounds(points.map((p) => [p.lat, p.lng] as [number, number]), { padding: [56, 56], maxZoom: 14 });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
