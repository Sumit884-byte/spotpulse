"use client";

import { CircleMarker, Marker, Tooltip, useMapEvents } from "react-leaflet";
import L from "leaflet";
import type { DinerRequest } from "@/lib/types";
import { cuisineEmoji } from "@/lib/constants";
import { BaseMap, FlyTo } from "./Base";

const pinIcon = L.divIcon({ className: "", html: `<div class="sp-pin">📍</div>`, iconSize: [30, 30], iconAnchor: [15, 28] });

function ClickCatcher({ onPick }: { onPick: (p: { lat: number; lng: number }) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

export default function PickMap({
  pin,
  onPick,
  requests,
  flyTo,
}: {
  pin: { lat: number; lng: number } | null;
  onPick: (p: { lat: number; lng: number }) => void;
  requests: DinerRequest[];
  flyTo: { lat: number; lng: number } | null;
}) {
  return (
    <BaseMap zoom={13}>
      <ClickCatcher onPick={onPick} />
      {requests.map((r) => (
        <CircleMarker
          key={r.id}
          center={[r.lat, r.lng]}
          radius={4 + Math.min(6, r.votes)}
          pathOptions={{ color: "#ff4fd8", weight: 2, fillColor: "#ff4fd8", fillOpacity: 0.5 }}
        >
          <Tooltip>
            {cuisineEmoji(r.cuisine)} {r.cuisine} · {r.votes}
          </Tooltip>
        </CircleMarker>
      ))}
      {pin && <Marker position={[pin.lat, pin.lng]} icon={pinIcon} />}
      <FlyTo target={flyTo} zoom={15} />
    </BaseMap>
  );
}
