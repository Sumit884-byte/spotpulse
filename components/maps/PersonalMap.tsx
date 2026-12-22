"use client";

import { Fragment } from "react";
import { CircleMarker, Marker, Tooltip } from "react-leaflet";
import L from "leaflet";
import { BaseMap, FitTo } from "./Base";

export interface PersonalSpot {
  id: string;
  name: string;
  lat: number;
  lng: number;
  n: number;
  avg: number; // 0..1
  color: string;
}

function countIcon(n: number, color: string) {
  return L.divIcon({
    className: "",
    html: `<div class="sp-badge" style="width:30px;height:30px;font-size:12px;background:${color};color:${color === "#ffd60a" ? "#0a0a0a" : "#fff"}">${n}×</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

/** Private heatmap: pixel-sized glows so spots stay visible at any zoom. */
export default function PersonalMap({ spots }: { spots: PersonalSpot[] }) {
  return (
    <BaseMap className="h-full w-full">
      {spots.map((s) => (
        <Fragment key={s.id}>
          <CircleMarker
            center={[s.lat, s.lng]}
            radius={26 + Math.min(s.n, 8) * 4}
            pathOptions={{ stroke: false, fillColor: s.color, fillOpacity: 0.18 }}
            interactive={false}
          />
          <CircleMarker
            center={[s.lat, s.lng]}
            radius={16 + Math.min(s.n, 8) * 2}
            pathOptions={{ stroke: false, fillColor: s.color, fillOpacity: 0.35 }}
            interactive={false}
          />
          <Marker position={[s.lat, s.lng]} icon={countIcon(s.n, s.color)}>
            <Tooltip direction="top" offset={[0, -16]}>
              {s.name} · {Math.round(s.avg * 100)}%
            </Tooltip>
          </Marker>
        </Fragment>
      ))}
      <FitTo points={spots} />
    </BaseMap>
  );
}
