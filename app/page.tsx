"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Hand, RefreshCw, Truck } from "lucide-react";
import type { ZonesResponse } from "@/lib/types";
import { WINDOWS, scoreColor, scoreTextColor, windowForHour } from "@/lib/constants";
import { addDays, cityNow, dayLabel } from "@/lib/time";
import { useProfile } from "@/lib/client";
import { cn } from "@/lib/utils";
import ZoneDrawer from "@/components/ZoneSheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { BorderBeam } from "@/components/ui/border-beam";
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text";
import { BlurFade } from "@/components/ui/blur-fade";

const DemandMap = dynamic(() => import("@/components/maps/DemandMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-secondary/40" />,
});

export default function HeatmapPage() {
  const [today, setToday] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [winIdx, setWinIdx] = useState(1);
  const [showReq, setShowReq] = useState(true);
  const [showComp, setShowComp] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [data, setData] = useState<ZonesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [profile] = useProfile();

  useEffect(() => {
    const now = cityNow();
    setToday(now.date);
    setDate(now.date);
    const q = new URLSearchParams(window.location.search);
    const qWin = WINDOWS.findIndex((w) => w.id === q.get("window"));
    setWinIdx(qWin >= 0 ? qWin : Math.max(0, WINDOWS.findIndex((w) => w.id === windowForHour(now.hour))));
    if (q.get("zone")) setSelected(q.get("zone"));
  }, []);

  const win = WINDOWS[winIdx];

  useEffect(() => {
    if (!date) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    fetch(`/api/zones?date=${date}&window=${win.id}&comp=${profile.competition}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: ZonesResponse) => setData(d))
      .catch((e) => e.name !== "AbortError" && setError("Couldn't load demand data."))
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [date, win.id, profile.competition, reload]);

  const days = useMemo(() => (today ? Array.from({ length: 7 }, (_, i) => addDays(today, i)) : []), [today]);
  const zone = data?.zones.find((z) => z.id === selected) ?? null;
  const rank = zone && data ? data.zones.indexOf(zone) + 1 : 0;

  return (
    <main className="relative h-dvh overflow-hidden">
      <div className="absolute inset-0">
        <DemandMap
          zones={data?.zones ?? []}
          requests={data?.requests ?? []}
          trucks={data?.trucks ?? []}
          showRequests={showReq}
          showCompetition={showComp}
          selectedId={selected}
          onSelect={setSelected}
        />
      </div>
      {/* fade map edges into the UI chrome */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[400] h-40 bg-gradient-to-b from-background/90 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[400] h-72 bg-gradient-to-t from-background via-background/70 to-transparent md:hidden" />
      <div className="pointer-events-none absolute inset-y-0 left-0 z-[400] hidden w-[560px] bg-gradient-to-r from-background/85 via-background/40 to-transparent md:block" />

      {/* ── Top bar ── */}
      <header
        className="pointer-events-none absolute inset-x-0 top-0 z-[500] px-3 md:px-5 md:pt-5!"
        style={{ paddingTop: "max(12px, env(safe-area-inset-top))" }}
      >
        <div className="pointer-events-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 rounded-2xl border bg-card/80 py-1.5 pr-3.5 pl-1.5 backdrop-blur-xl">
            <img src="/icon.svg" alt="" className="size-9 rounded-xl" />
            <div className="leading-tight">
              <div className="text-[15px] font-bold tracking-tight">SpotPulse</div>
              <AnimatedShinyText className="mx-0 text-[11px] font-medium text-neutral-200/90 dark:text-neutral-200/90" shimmerWidth={60}>
                ● Live demand · Austin
              </AnimatedShinyText>
            </div>
          </div>
          {data && (
            <div className="rounded-2xl border bg-card/80 px-3.5 py-1.5 text-right backdrop-blur-xl">
              <div className="text-[15px] font-bold tabular">
                {data.weather.icon} {data.weather.tempF != null ? `${data.weather.tempF}°F` : "—"}
              </div>
              <div className="text-[11px] font-medium text-muted-foreground">
                {data.weather.available ? `${data.weather.label} · ${data.weather.precipPct}% rain` : data.weather.label}
              </div>
            </div>
          )}
        </div>

        <ToggleGroup
          type="single"
          value={date ?? ""}
          onValueChange={(v) => {
            if (!v) return;
            setDate(v);
            setSelected(null);
          }}
          className="no-scrollbar pointer-events-auto mt-2.5 -mr-3 flex w-auto justify-start gap-1.5 overflow-x-auto pr-3"
          spacing={1}
        >
          {days.map((d) => (
            <ToggleGroupItem
              key={d}
              value={d}
              variant="chip"
              className="h-10 shrink-0 rounded-xl bg-card/80 px-3.5 text-[13px] font-semibold backdrop-blur-xl"
            >
              {dayLabel(d, today!)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        {(data?.holiday || (data?.notes.length ?? 0) > 0) && (
          <div className="pointer-events-auto mt-2 flex flex-wrap gap-1.5">
            {data?.holiday && (
              <Badge className="h-6 gap-1 rounded-md">
                <CalendarDays /> {data.holiday}
              </Badge>
            )}
            {data?.notes.map((n) => (
              <Badge key={n} variant="secondary" className="h-6 rounded-md bg-card/80 backdrop-blur">
                {n}
              </Badge>
            ))}
          </div>
        )}
      </header>

      {/* ── Bottom control panel ── */}
      {/* phones: docked above the tab bar · tablet: floating bottom-left card · desktop: full-height left panel */}
      <section
        className="absolute inset-x-0 bottom-[calc(86px+env(safe-area-inset-bottom))] z-[600] px-3 md:inset-x-auto md:bottom-5 md:left-5 md:w-[400px] md:px-0 lg:top-[168px] lg:w-[420px]"
      >
        <div className="rounded-[1.75rem] border bg-card/85 p-4 shadow-[0_-10px_50px_rgb(0_0_0/0.5)] backdrop-blur-xl lg:flex lg:max-h-full lg:flex-col lg:overflow-y-auto lg:p-5">
          {error && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-2.5 pl-3 text-sm font-medium text-destructive">
              {error}
              <Button size="sm" variant="destructive" onClick={() => setReload((x) => x + 1)}>
                <RefreshCw /> Retry
              </Button>
            </div>
          )}

          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Top spots · {win.label}</h2>
            {loading && <RefreshCw className="size-3.5 animate-spin text-muted-foreground" />}
          </div>

          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
            {data
              ? data.zones.slice(0, 6).map((z, i) => (
                  <BlurFade key={`${z.id}-${date}-${win.id}`} delay={i * 0.04} direction="left" offset={10}>
                    <button
                      onClick={() => setSelected(z.id)}
                      className={cn(
                        "relative flex min-w-[164px] items-center gap-2.5 overflow-hidden rounded-2xl border bg-background/60 p-2.5 text-left transition hover:border-foreground/25 active:scale-[0.97] lg:w-full",
                        i === 0 && "border-primary/30",
                      )}
                    >
                      <span
                        className="flex size-11 shrink-0 items-center justify-center rounded-xl text-lg font-extrabold tabular"
                        style={{ background: scoreColor(z.score), color: scoreTextColor(z.score) }}
                      >
                        {z.score}
                      </span>
                      <span className="min-w-0 lg:flex-1">
                        <span className="block truncate text-sm font-semibold">{z.name}</span>
                        <span className="block text-xs font-medium text-primary">Peak {z.peak.label}</span>
                      </span>
                      {i === 0 && <BorderBeam size={60} duration={5} colorFrom="#ffd60a" colorTo="#ff3b30" borderWidth={1.5} />}
                    </button>
                  </BlurFade>
                ))
              : Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[66px] min-w-[164px] rounded-2xl" />)}
          </div>

          <div className="mt-4">
            <div className="mb-3 flex items-baseline justify-between">
              <span className="text-xl font-bold tracking-tight">{win.label}</span>
              <span className="text-sm font-medium text-muted-foreground tabular">{win.range}</span>
            </div>
            <Slider
              min={0}
              max={WINDOWS.length - 1}
              step={1}
              value={[winIdx]}
              onValueChange={([v]) => {
                setWinIdx(v);
                setSelected(null);
              }}
              aria-label="Time of day"
              trackClassName="heat-gradient data-horizontal:h-2.5"
              rangeClassName="bg-transparent"
              thumbClassName="size-7 border-[5px] border-background bg-white shadow-[0_0_0_2px_white,0_4px_14px_rgb(0_0_0/0.6)]"
            />
            <div className="mt-2 grid grid-cols-5 text-center">
              {WINDOWS.map((w, i) => (
                <button
                  key={w.id}
                  onClick={() => {
                    setWinIdx(i);
                    setSelected(null);
                  }}
                  className={cn("py-1 text-[11px] font-semibold transition-colors", i === winIdx ? "text-foreground" : "text-muted-foreground")}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="flex h-12 items-center justify-between gap-2 rounded-xl border bg-background/60 px-3 text-[13px] font-semibold">
              <span className="flex items-center gap-2">
                <Hand className="size-4 text-request" /> Requests
              </span>
              <Switch checked={showReq} onCheckedChange={setShowReq} />
            </label>
            <label className="flex h-12 items-center justify-between gap-2 rounded-xl border bg-background/60 px-3 text-[13px] font-semibold">
              <span className="flex items-center gap-2">
                <Truck className="size-4" /> Trucks
              </span>
              <Switch checked={showComp} onCheckedChange={setShowComp} />
            </label>
          </div>
        </div>
      </section>

      <ZoneDrawer zone={zone} rank={rank} windowLabel={win.label} onClose={() => setSelected(null)} />
    </main>
  );
}
