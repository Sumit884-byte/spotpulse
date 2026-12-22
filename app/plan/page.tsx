"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Car, Clock, Crosshair, LocateFixed, MapPin, Navigation, Sparkles, Timer, TriangleAlert } from "lucide-react";
import type { PlanResult } from "@/lib/types";
import { CITY, COMPETITION_MODES, CUISINES } from "@/lib/constants";
import { fmtHour } from "@/lib/time";
import { getPosition, useProfile, useShifts } from "@/lib/client";
import { cn } from "@/lib/utils";
import ScoreBadge from "@/components/ScoreBadge";
import { PageHeader, Screen, SectionLabel } from "@/components/sp";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { BlurFade } from "@/components/ui/blur-fade";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { ShineBorder } from "@/components/ui/shine-border";

const HOUR_OPTS = Array.from({ length: 20 }, (_, i) => i + 6); // 6 AM … 1 AM (25)

export default function PlanPage() {
  const [profile, setProfile, ready] = useProfile();
  const [shifts] = useShifts();
  const [scope, setScope] = useState<"today" | "week">("today");
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [results, setResults] = useState<PlanResult[] | null>(null);
  const [loading, setLoading] = useState(false);

  const update = (p: Partial<typeof profile>) => setProfile((prev) => ({ ...prev, ...p }));

  async function useGps() {
    setLocating(true);
    try {
      setOrigin(await getPosition());
      toast.success("Using your current location");
    } catch (e) {
      toast.error(`${(e as Error).message} — starting from downtown`);
    } finally {
      setLocating(false);
    }
  }

  async function run() {
    setLoading(true);
    setResults(null);
    setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...profile, scope, origin: origin ?? CITY.center, history: shifts }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setResults(json.results);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <PageHeader eyebrow="Smart planner" title="Where should I park?" subtitle="Ranked setup spots for your menu, hours and range." />

      <div className="lg:grid lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:items-start lg:gap-12">
      <div className={cn("space-y-7 transition-opacity lg:sticky lg:top-10", !ready && "opacity-50")}>
        <BlurFade delay={0.06}>
          <SectionLabel>What are you serving?</SectionLabel>
          <ToggleGroup
            type="single"
            value={profile.cuisine}
            onValueChange={(v) => v && update({ cuisine: v as typeof profile.cuisine })}
            className="grid w-full grid-cols-3"
            spacing={2}
          >
            {CUISINES.map((c) => (
              <ToggleGroupItem key={c.id} value={c.id} variant="chip" size="xl" className="h-[4.25rem] w-full min-w-0 flex-col gap-1 px-1 text-[13px]">
                <span className="text-[1.4rem] leading-none">{c.emoji}</span>
                {c.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </BlurFade>

        <BlurFade delay={0.1}>
          <SectionLabel>Operating hours</SectionLabel>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <HourSelect
              label="Start"
              value={profile.startHour}
              onChange={(v) => update({ startHour: v, endHour: Math.max(v + 1, profile.endHour) })}
              opts={HOUR_OPTS.slice(0, -1)}
            />
            <span className="text-sm font-medium text-muted-foreground">to</span>
            <HourSelect label="End" value={profile.endHour} onChange={(v) => update({ endHour: v })} opts={HOUR_OPTS.filter((h) => h > profile.startHour)} />
          </div>
        </BlurFade>

        <BlurFade delay={0.14}>
          <SectionLabel action={<span className="text-lg font-bold tabular">{profile.radiusKm} km</span>}>Max travel radius</SectionLabel>
          <Slider
            min={1}
            max={30}
            value={[profile.radiusKm]}
            onValueChange={([v]) => update({ radiusKm: v })}
            aria-label="Max travel radius"
            trackClassName="data-horizontal:h-2"
            thumbClassName="size-7 border-[5px] border-background bg-white shadow-[0_0_0_2px_var(--primary)]"
          />
          <Button variant="outline" size="xl" onClick={useGps} disabled={locating} className="mt-4 w-full justify-between rounded-xl px-4 text-sm font-semibold">
            <span className="flex items-center gap-2.5">
              {origin ? <LocateFixed className="text-ok" /> : <MapPin className="text-muted-foreground" />}
              {locating ? "Locating…" : origin ? "From your current location" : "Starting from downtown"}
            </span>
            <span className="flex items-center gap-1 text-primary">
              <Crosshair className="size-4" /> GPS
            </span>
          </Button>
        </BlurFade>

        <BlurFade delay={0.18}>
          <SectionLabel>Competition</SectionLabel>
          <ToggleGroup
            type="single"
            value={profile.competition}
            onValueChange={(v) => v && update({ competition: v as typeof profile.competition })}
            className="grid w-full grid-cols-3 items-stretch"
            spacing={2}
          >
            {COMPETITION_MODES.map((m) => (
              <ToggleGroupItem key={m.id} value={m.id} variant="chip" size="xl" className="h-auto min-h-16 w-full flex-col gap-0.5 px-2 py-2.5 text-[13px] leading-tight whitespace-normal">
                {m.label}
                <span className="text-[11px] font-medium opacity-85">{m.hint}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </BlurFade>

        <BlurFade delay={0.22}>
          <SectionLabel>When</SectionLabel>
          <ToggleGroup type="single" value={scope} onValueChange={(v) => v && setScope(v as typeof scope)} className="grid w-full grid-cols-2" spacing={2}>
            <ToggleGroupItem value="today" variant="chip" size="xl" className="w-full">
              Today
            </ToggleGroupItem>
            <ToggleGroupItem value="week" variant="chip" size="xl" className="w-full">
              Best day this week
            </ToggleGroupItem>
          </ToggleGroup>
        </BlurFade>

        <BlurFade delay={0.26}>
          <ShimmerButton
            onClick={run}
            disabled={loading}
            background="var(--primary)"
            shimmerColor="#ffffff"
            borderRadius="18px"
            className="h-16 w-full text-lg font-bold text-primary-foreground shadow-[0_10px_40px_rgb(255_214_10/0.3)] disabled:opacity-70 dark:text-primary-foreground"
          >
            <Sparkles className="mr-2 size-5" />
            {loading ? "Crunching demand…" : "Find my spots"}
          </ShimmerButton>
          {shifts.length > 0 && (
            <p className="mt-2.5 text-center text-xs font-medium text-muted-foreground">
              Personalized with {shifts.length} logged shift{shifts.length > 1 ? "s" : ""}
            </p>
          )}
        </BlurFade>
      </div>

      <section id="results" className="mt-10 scroll-mt-6 lg:mt-0">
        {!loading && !results && (
          <Card className="hidden min-h-[420px] items-center justify-center gap-3 rounded-3xl border-dashed bg-card/40 p-8 text-center lg:flex">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
              <Sparkles className="size-7" />
            </span>
            <p className="text-lg font-semibold">Your ranked spots appear here</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Set your menu, hours and range on the left, then hit “Find my spots” for the best 3–5 places to park.
            </p>
          </Card>
        )}
        {loading && (
          <div className="space-y-3">
            <SectionLabel>Ranking spots…</SectionLabel>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-52 rounded-3xl" />
              ))}
            </div>
          </div>
        )}

        {results && (
          <>
            <SectionLabel>{results.length ? `Top ${results.length} spots` : "No spots found"}</SectionLabel>
            {results.length === 0 && (
              <Card className="p-5 text-sm text-muted-foreground">
                Nothing within {profile.radiusKm} km for those hours{scope === "today" ? " (hours already past today are skipped)" : ""}. Try a bigger
                radius, later hours, or “Best day this week”.
              </Card>
            )}
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {results.map((r, i) => (
                <BlurFade key={r.zoneId} delay={i * 0.08} direction="up" className={cn("h-full", i === 0 && "md:col-span-2 lg:col-span-1 xl:col-span-2")}>
                  <ResultCard r={r} />
                </BlurFade>
              ))}
            </div>
          </>
        )}
      </section>
      </div>
    </Screen>
  );
}

function ResultCard({ r }: { r: PlanResult }) {
  const top = r.rank === 1;
  return (
    <Card className={cn("relative h-full gap-0 overflow-hidden rounded-3xl p-5", top && "bg-gradient-to-b from-primary/[0.07] to-card")}>
      {top && <ShineBorder borderWidth={1.5} duration={10} shineColor={["#ffd60a", "#ff8a00", "#ff3b30"]} />}
      <div className="flex items-start gap-4">
        <ScoreBadge score={r.score} />
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-1.5">
            <Badge variant={top ? "default" : "secondary"} className="h-6 rounded-md px-2 text-xs font-bold">
              #{r.rank}
            </Badge>
            <span className="text-xs font-semibold text-muted-foreground">{r.dayLabel}</span>
          </div>
          <h3 className="text-xl leading-tight font-bold tracking-tight">{r.name}</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge className="h-6 gap-1 rounded-md px-2 font-semibold">
              <Clock /> {r.peak.label}
            </Badge>
            <Badge variant="outline" className="h-6 gap-1 rounded-md px-2">
              <Timer /> {r.dwellMin}m dwell
            </Badge>
            <Badge variant="outline" className="h-6 gap-1 rounded-md px-2">
              <Car /> {r.driveMin} min · {r.distanceKm} km
            </Badge>
          </div>
        </div>
      </div>

      <ul className="mt-4 space-y-2">
        {r.reasons.map((x) => (
          <li key={x.text} className="flex items-start gap-3 text-[15px] leading-snug">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-base">{x.icon}</span>
            <span className="pt-0.5 font-medium">{x.text}</span>
          </li>
        ))}
      </ul>

      {r.warnings.length > 0 && (
        <div className="mt-3 space-y-1">
          {r.warnings.slice(0, 2).map((w) => (
            <div key={w} className="flex items-start gap-2 text-[13px] font-medium text-warn">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              {w.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, "")}
            </div>
          ))}
        </div>
      )}

      <div className="grow" />
      <Button asChild size="xl" variant={top ? "default" : "secondary"} className="mt-5 w-full">
        <a href={r.navigateUrl} target="_blank" rel="noreferrer">
          <Navigation /> Navigate
        </a>
      </Button>
    </Card>
  );
}

function HourSelect({ value, onChange, opts, label }: { value: number; onChange: (v: number) => void; opts: number[]; label: string }) {
  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger aria-label={label} className="h-14! w-full rounded-xl bg-card px-4 text-base font-semibold">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="z-[1200] max-h-72">
        {opts.map((h) => (
          <SelectItem key={h} value={String(h)} className="h-10 text-[15px]">
            {fmtHour(h)}
            {h >= 24 ? " (+1 day)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
