"use client";

import { Fragment, useMemo } from "react";
import { Circle, CircleMarker, Marker, Tooltip } from "react-leaflet";
import L from "leaflet";
import type { ActiveTruck, DinerRequest, ScoredZone } from "@/lib/types";
import { cuisineEmoji, scoreColor, scoreTextColor } from "@/lib/constants";
import { useMediaQuery } from "@/lib/client";
import { BaseMap, FlyTo, ShiftView } from "./Base";

function badgeIcon(score: number, selected: boolean) {
  return L.divIcon({
    className: "",
    html: `<div class="sp-badge${selected ? " selected" : ""}" style="background:${scoreColor(score)};color:${scoreTextColor(score)}">${score}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

const truckIcon = L.divIcon({ className: "", html: `<div class="sp-truck">🚚</div>`, iconSize: [24, 24], iconAnchor: [12, 12] });

export default function DemandMap({
  zones,
  requests,
  trucks,
  showRequests,
  showCompetition,
  selectedId,
  onSelect,
  me,
}: {
  zones: ScoredZone[];
  requests: DinerRequest[];
  trucks: ActiveTruck[];
  showRequests: boolean;
  showCompetition: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  me?: { lat: number; lng: number } | null;
}) {
  const selected = zones.find((z) => z.id === selectedId) ?? null;
  // Tablet/desktop: controls float on the left (≈420px), the spot sheet slides in on the right.
  const side = useMediaQuery("(min-width: 768px)");
  const desktop = useMediaQuery("(min-width: 1024px)"); // the panel only covers the left edge on desktop
  // Paint low scores first so hot zones sit on top.
  const ordered = useMemo(() => [...zones].sort((a, b) => a.score - b.score), [zones]);

  return (
    <BaseMap>
      {ordered.map((z) => {
        const c = scoreColor(z.score);
        const t = z.score / 100;
        return (
          <Fragment key={z.id}>
            {/* soft outer glow → inner core gives a heatmap look without a plugin */}
            <Circle center={[z.lat, z.lng]} radius={z.radiusM * 2} pathOptions={{ stroke: false, fillColor: c, fillOpacity: 0.06 + 0.1 * t }} interactive={false} />
            <Circle center={[z.lat, z.lng]} radius={z.radiusM * 1.35} pathOptions={{ stroke: false, fillColor: c, fillOpacity: 0.12 + 0.16 * t }} interactive={false} />
            <Circle
              center={[z.lat, z.lng]}
              radius={z.radiusM}
              pathOptions={{
                stroke: z.id === selectedId,
                color: "#fff",
                weight: 3,
                fillColor: c,
                fillOpacity: 0.25 + 0.3 * t,
              }}
              eventHandlers={{ click: () => onSelect(z.id) }}
            />
            <Marker position={[z.lat, z.lng]} icon={badgeIcon(z.score, z.id === selectedId)} eventHandlers={{ click: () => onSelect(z.id) }} zIndexOffset={z.score * 10}>
              <Tooltip direction="top" offset={[0, -18]}>{z.name}</Tooltip>
            </Marker>
          </Fragment>
        );
      })}

      {showRequests &&
        requests.map((r) => (
          <CircleMarker
            key={r.id}
            center={[r.lat, r.lng]}
            radius={4 + Math.min(6, r.votes)}
            pathOptions={{ color: "#ff4fd8", weight: 2, fillColor: "#ff4fd8", fillOpacity: 0.55 }}
          >
            <Tooltip>
              {cuisineEmoji(r.cuisine)} {r.cuisine} · {r.votes} vote{r.votes > 1 ? "s" : ""}
            </Tooltip>
          </CircleMarker>
        ))}

      {showCompetition &&
        trucks.map((t) => (
          <Marker key={t.id} position={[t.lat, t.lng]} icon={truckIcon} zIndexOffset={2000}>
            <Tooltip>
              🚚 {t.name} · {cuisineEmoji(t.cuisine)} {t.cuisine}
            </Tooltip>
          </Marker>
        ))}

      {me && (
        <CircleMarker center={[me.lat, me.lng]} radius={8} pathOptions={{ color: "#fff", weight: 3, fillColor: "#0a84ff", fillOpacity: 1 }}>
          <Tooltip>You</Tooltip>
        </CircleMarker>
      )}

      <ShiftView px={desktop ? -220 : 0} />
      <FlyTo target={selected} offsetY={side ? 0 : 0.3} offsetX={side ? 0.04 : 0} />
    </BaseMap>
  );
}
