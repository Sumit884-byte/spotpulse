"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { AlertTriangle, ClipboardCheck, Clock, Footprints, Hand, Navigation, PartyPopper, Timer, TrendingUp, Truck } from "lucide-react";
import type { ScoredZone } from "@/lib/types";
import { cuisineEmoji, scoreColor } from "@/lib/constants";
import { fmtHour } from "@/lib/time";
import { navUrl, useMediaQuery } from "@/lib/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BlurFade } from "@/components/ui/blur-fade";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import ScoreBadge from "./ScoreBadge";
import { SectionLabel, SignalBar } from "./sp";

export default function ZoneDrawer({
  zone,
  rank,
  windowLabel,
  onClose,
}: {
  zone: ScoredZone | null;
  rank: number;
  windowLabel: string;
  onClose: () => void;
}) {
  // Bottom sheet on phones; a side panel on tablet/desktop so the map stays visible.
  const side = useMediaQuery("(min-width: 768px)");
  return (
    <Drawer open={!!zone} onOpenChange={(o) => !o && onClose()} direction={side ? "right" : "bottom"} key={side ? "side" : "bottom"}>
      <DrawerContent
        className={
          side
            ? "z-[1100] w-[440px]! max-w-[calc(100vw-120px)]! rounded-l-[2rem] border-l bg-card lg:w-[480px]!"
            : "z-[1100] mx-auto max-h-[74dvh] max-w-xl border-x bg-card data-[vaul-drawer-direction=bottom]:rounded-t-[2rem]"
        }
        overlayClassName="z-[1050] bg-black/25 supports-backdrop-filter:backdrop-blur-none"
      >
        {zone && <ZoneBody zone={zone} rank={rank} windowLabel={windowLabel} />}
      </DrawerContent>
    </Drawer>
  );
}

function ZoneBody({ zone, rank, windowLabel }: { zone: ScoredZone; rank: number; windowLabel: string }) {
  return (
    <>
      <div className="overflow-y-auto px-5 pt-4 pb-3 md:flex-1 md:px-6 md:pt-7">
        <div className="flex items-start gap-4">
          <ScoreBadge score={zone.score} size="lg" />
          <div className="min-w-0 flex-1 pt-0.5">
            <Badge variant="secondary" className="mb-1.5 h-6 rounded-md px-2 text-[11px] font-semibold">
              #{rank} for {windowLabel.toLowerCase()}
            </Badge>
            <DrawerTitle className="text-2xl leading-tight font-bold tracking-tight">{zone.name}</DrawerTitle>
            <DrawerDescription asChild>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge className="h-7 gap-1 rounded-lg px-2.5 text-[13px] font-semibold">
                  <Clock /> Peak {zone.peak.label}
                </Badge>
                <Badge variant="outline" className="h-7 gap-1 rounded-lg px-2.5 text-[13px] font-medium">
                  <Timer /> ~{zone.dwellMin} min dwell
                </Badge>
              </div>
            </DrawerDescription>
          </div>
        </div>

        <SectionLabel className="mt-6">Why this spot is hot</SectionLabel>
        <ul className="space-y-2">
          {zone.reasons.map((r, i) => (
            <BlurFade key={r.text} delay={0.05 + i * 0.06} direction="up" offset={6}>
              <li className="flex items-center gap-3 rounded-2xl border bg-background/60 p-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-xl">{r.icon}</span>
                <span className="text-[15px] leading-snug font-medium">{r.text}</span>
              </li>
            </BlurFade>
          ))}
        </ul>

        {zone.warnings.length > 0 && (
          <ul className="mt-2 space-y-1.5">
            {zone.warnings.map((w) => (
              <li key={w} className="flex items-start gap-2 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-sm font-medium text-warn">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                {w.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, "")}
              </li>
            ))}
          </ul>
        )}

        <SectionLabel className="mt-6">Hour by hour</SectionLabel>
        <div className="flex items-end gap-2">
          {zone.hourly.map((h, i) => {
            const peak = h.hour >= zone.peak.start && h.hour < zone.peak.end;
            return (
              <div key={h.hour} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-[11px] font-semibold tabular text-muted-foreground">{h.score}</span>
                <div className="flex h-16 w-full items-end overflow-hidden rounded-lg bg-secondary">
                  <motion.div
                    className="w-full rounded-lg"
                    style={{ background: scoreColor(h.score), opacity: peak ? 1 : 0.55 }}
                    initial={{ height: 0 }}
                    animate={{ height: `${h.score}%` }}
                    transition={{ delay: 0.1 + i * 0.05, type: "spring", stiffness: 180, damping: 22 }}
                  />
                </div>
                <span className={peak ? "text-[11px] font-bold text-foreground" : "text-[11px] font-medium text-muted-foreground"}>
                  {fmtHour(h.hour).replace(" ", "").toLowerCase()}
                </span>
              </div>
            );
          })}
        </div>

        <SectionLabel className="mt-6">Signal breakdown</SectionLabel>
        <div className="grid grid-cols-2 gap-x-5 gap-y-4">
          <SignalBar label="Busyness" icon={<TrendingUp className="size-3.5" />} value={zone.signals.busyness} color="var(--heat-4)" />
          <SignalBar label="Street context" icon={<Footprints className="size-3.5" />} value={zone.signals.street} color="var(--heat-2)" />
          <SignalBar label="Catalysts" icon={<PartyPopper className="size-3.5" />} value={zone.signals.catalysts} color="var(--heat-3)" />
          <SignalBar label="Diner requests" icon={<Hand className="size-3.5" />} value={zone.signals.requests} color="var(--request)" />
        </div>

        <div className="mt-5 flex flex-wrap gap-1.5">
          <Badge variant="secondary" className="h-7 gap-1.5 rounded-lg px-2.5">
            <Truck />
            {zone.competitors === 0 ? "No trucks" : `${zone.competitors} truck${zone.competitors > 1 ? "s" : ""}`}
            {zone.competitorCuisines.length > 0 && <span>{zone.competitorCuisines.map(cuisineEmoji).join("")}</span>}
          </Badge>
          {zone.requestCount > 0 && (
            <Badge variant="secondary" className="h-7 gap-1.5 rounded-lg px-2.5">
              <Hand /> {zone.requestCount} requests {zone.topCuisines.map(cuisineEmoji).join("")}
            </Badge>
          )}
          <Badge variant="outline" className="h-7 rounded-lg px-2.5 text-muted-foreground">
            {zone.dataSource === "besttime" ? "Live venue forecast" : "Baseline forecast"}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-2 border-t bg-card px-5 pt-3" style={{ paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}>
        <Button asChild size="xl">
          <a href={navUrl(zone.lat, zone.lng)} target="_blank" rel="noreferrer">
            <Navigation /> Navigate
          </a>
        </Button>
        <Button asChild size="xl" variant="outline">
          <Link href={`/log?zone=${zone.id}`}>
            <ClipboardCheck /> Log
          </Link>
        </Button>
      </div>
    </>
  );
}
