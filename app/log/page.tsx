"use client";

import dynamic from "next/dynamic";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Crosshair, Trash2 } from "lucide-react";
import type { SalesTier, ShiftLog } from "@/lib/types";
import { TIERS, cuisineEmoji } from "@/lib/constants";
import { cityNow, dayLabel, fmtHour, fmtRange } from "@/lib/time";
import { distanceKm, getPosition, getVendorId, useProfile, useShifts } from "@/lib/client";
import type { PersonalSpot } from "@/components/maps/PersonalMap";
import { PageHeader, Screen, SectionLabel } from "@/components/sp";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BlurFade } from "@/components/ui/blur-fade";
import { Ripple } from "@/components/ui/ripple";
import { MagicCard } from "@/components/ui/magic-card";

const PersonalMap = dynamic(() => import("@/components/maps/PersonalMap"), { ssr: false });

type ZoneMeta = { id: string; name: string; lat: number; lng: number; radiusM: number };

export default function LogPage() {
  return (
    <Suspense>
      <LogInner />
    </Suspense>
  );
}

function tierColor(avg: number) {
  return avg >= 0.75 ? TIERS[2].color : avg >= 0.4 ? TIERS[1].color : TIERS[0].color;
}

function LogInner() {
  const params = useSearchParams();
  const [zones, setZones] = useState<ZoneMeta[]>([]);
  const [zoneId, setZoneId] = useState<string>(params.get("zone") ?? "");
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [shifts, setShifts] = useShifts();
  const [profile] = useProfile();
  const [now, setNow] = useState<{ date: string; hour: number; dow: number } | null>(null);
  const [start, setStart] = useState(11);
  const [end, setEnd] = useState(14);
  const [needSpot, setNeedSpot] = useState(false);

  useEffect(() => {
    const n = cityNow();
    setNow(n);
    const e = Math.max(n.hour, 1);
    setEnd(e);
    setStart(Math.max(0, e - 3));
    fetch("/api/meta")
      .then((r) => r.json())
      .then((m) => setZones(m.zones))
      .catch(() => toast.error("Couldn't load spots"));
  }, []);

  async function detect() {
    setLocating(true);
    try {
      const p = await getPosition();
      setPos(p);
      const nearest = zones.map((z) => ({ z, d: distanceKm(p, z) })).sort((a, b) => a.d - b.d)[0];
      if (nearest && nearest.d < 2) {
        setZoneId(nearest.z.id);
        setNeedSpot(false);
        toast.success(`You're at ${nearest.z.name}`);
      } else {
        toast.warning("Not inside a known zone — pick the closest one");
      }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLocating(false);
    }
  }

  function log(tier: SalesTier) {
    const z = zones.find((x) => x.id === zoneId);
    if (!z || !now) {
      setNeedSpot(true);
      toast.warning("Pick your spot first");
      return;
    }
    const s: ShiftLog = {
      id: crypto.randomUUID(),
      vendorId: getVendorId(),
      zoneId: z.id,
      lat: pos?.lat ?? z.lat,
      lng: pos?.lng ?? z.lng,
      date: now.date,
      dow: now.dow,
      startHour: start,
      endHour: Math.max(start + 1, end),
      tier,
      cuisine: profile.cuisine,
      createdAt: new Date().toISOString(),
    };
    setShifts((prev) => [s, ...prev]);
    // Private by default: the device is the source of truth; the server copy is a backup.
    fetch("/api/shifts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) }).catch(() => {});
    const t = TIERS.find((x) => x.id === tier)!;
    toast.success(`${t.emoji} Logged ${t.label} at ${z.name}`, {
      action: { label: "Undo", onClick: () => setShifts((prev) => prev.filter((x) => x.id !== s.id)) },
    });
  }

  const zoneById = useMemo(() => new Map(zones.map((z) => [z.id, z])), [zones]);

  const spots: (PersonalSpot & { soldout: number })[] = useMemo(() => {
    const m = new Map<string, { n: number; sum: number; soldout: number }>();
    for (const s of shifts) {
      const e = m.get(s.zoneId) ?? { n: 0, sum: 0, soldout: 0 };
      e.n++;
      e.sum += TIERS.find((t) => t.id === s.tier)?.value ?? 0.5;
      if (s.tier === "soldout") e.soldout++;
      m.set(s.zoneId, e);
    }
    return [...m.entries()]
      .map(([id, e]) => {
        const z = zoneById.get(id);
        const avg = e.sum / e.n;
        return z ? { id, name: z.name, lat: z.lat, lng: z.lng, n: e.n, avg, soldout: e.soldout, color: tierColor(avg) } : null;
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .sort((a, b) => b.avg - a.avg || b.n - a.n);
  }, [shifts, zoneById]);

  const hourOpts = Array.from({ length: 26 }, (_, i) => i);

  return (
    <Screen>
      <PageHeader eyebrow="Feedback loop" title="End-of-shift check-in" subtitle="One tap builds your private heatmap and sharpens tomorrow's picks." />

      <div className="lg:grid lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:items-start lg:gap-12">
      <BlurFade delay={0.06} className="lg:sticky lg:top-10">
        <Card className="gap-0 rounded-[1.75rem] p-5 md:p-6">
          <SectionLabel>Where were you?</SectionLabel>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Select
              value={zoneId}
              onValueChange={(v) => {
                setZoneId(v);
                setNeedSpot(false);
              }}
            >
              <SelectTrigger
                aria-label="Spot"
                aria-invalid={needSpot || undefined}
                className="h-14! w-full min-w-0 rounded-xl bg-background/60 px-4 text-base font-semibold"
              >
                <SelectValue placeholder="Choose spot…" />
              </SelectTrigger>
              <SelectContent className="z-[1200] max-h-80">
                {zones.map((z) => (
                  <SelectItem key={z.id} value={z.id} className="h-10 text-[15px]">
                    {z.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="xl" onClick={detect} disabled={locating} className="rounded-xl px-4" aria-label="Detect my spot with GPS">
              <Crosshair className={locating ? "animate-spin" : ""} /> GPS
            </Button>
          </div>

          <SectionLabel className="mt-5">Shift hours</SectionLabel>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <HourSelect label="Shift start" value={start} onChange={setStart} opts={hourOpts.slice(0, 24)} />
            <span className="text-sm font-medium text-muted-foreground">to</span>
            <HourSelect label="Shift end" value={end} onChange={setEnd} opts={hourOpts.filter((h) => h > start)} />
          </div>

          <SectionLabel className="mt-6">How did it go? · tap to save</SectionLabel>
          <div className="grid grid-cols-3 gap-2.5">
            {TIERS.map((t) => (
              <button
                key={t.id}
                onClick={() => log(t.id)}
                className="group relative flex h-32 flex-col md:h-36 items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 text-base font-bold transition active:scale-95"
                style={{ borderColor: `${t.color}99`, background: `linear-gradient(180deg, ${t.color}26, ${t.color}0a)` }}
              >
                <span className="text-[2.6rem] leading-none transition-transform group-active:scale-125">{t.emoji}</span>
                {t.label}
              </button>
            ))}
          </div>
        </Card>
      </BlurFade>

      <div className="min-w-0">
      <BlurFade delay={0.12}>
        <SectionLabel className="mt-8 lg:mt-0">Your private heatmap</SectionLabel>
        {spots.length === 0 ? (
          <Card className="relative flex h-64 items-center md:h-80 justify-center overflow-hidden rounded-[1.75rem] p-6 text-center">
            <Ripple mainCircleSize={120} numCircles={6} className="opacity-60" />
            <div className="relative z-10 max-w-[260px]">
              <div className="text-3xl">📍</div>
              <p className="mt-2 text-[15px] font-semibold">No shifts yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                After a few check-ins your best spots light up here and the planner starts favoring them.
              </p>
            </div>
          </Card>
        ) : (
          <>
            <div className="h-60 overflow-hidden rounded-[1.75rem] border md:h-80">
              <PersonalMap spots={spots} />
            </div>
            <div className="mt-3 grid gap-2 md:grid-cols-2" role="list">
              {spots.map((s, i) => (
                <MagicCard key={s.id} className="rounded-2xl" gradientColor="#262a36" gradientOpacity={0.6}>
                  <div role="listitem" className="flex items-center gap-3 p-3.5">
                    <span className="w-5 text-center text-base font-bold text-muted-foreground tabular">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-semibold">{s.name}</span>
                        <span className="text-sm font-bold tabular" style={{ color: s.color }}>
                          {Math.round(s.avg * 100)}%
                        </span>
                      </div>
                      <Progress value={s.avg * 100} className="mt-2 h-1.5" indicatorStyle={{ background: s.color }} />
                      <div className="mt-1.5 text-xs text-muted-foreground">
                        {s.n} shift{s.n > 1 ? "s" : ""} · {s.soldout} sold out
                      </div>
                    </div>
                  </div>
                </MagicCard>
              ))}
            </div>
          </>
        )}
      </BlurFade>

      {shifts.length > 0 && now && (
        <BlurFade delay={0.16}>
          <SectionLabel className="mt-8">Recent shifts</SectionLabel>
          <Card className="gap-0 divide-y rounded-[1.5rem] py-0">
            {shifts.slice(0, 30).map((s) => {
              const t = TIERS.find((x) => x.id === s.tier)!;
              return (
                <div key={s.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex size-10 items-center justify-center rounded-xl text-xl" style={{ background: `${t.color}22` }}>
                    {t.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{zoneById.get(s.zoneId)?.name ?? s.zoneId}</div>
                    <div className="text-xs text-muted-foreground">
                      {dayLabel(s.date, now.date)} · {fmtRange(s.startHour, s.endHour)} {s.cuisine ? `· ${cuisineEmoji(s.cuisine)}` : ""}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-xl"
                    onClick={() => setShifts((prev) => prev.filter((x) => x.id !== s.id))}
                    aria-label="Delete shift"
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 />
                  </Button>
                </div>
              );
            })}
          </Card>
        </BlurFade>
      )}
      </div>
      </div>
    </Screen>
  );
}

function HourSelect({ value, onChange, opts, label }: { value: number; onChange: (v: number) => void; opts: number[]; label: string }) {
  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger aria-label={label} className="h-12! w-full rounded-xl bg-background/60 px-4 text-[15px] font-semibold">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="z-[1200] max-h-72">
        {opts.map((h) => (
          <SelectItem key={h} value={String(h)} className="h-10 text-[15px]">
            {fmtHour(h)}
            {h >= 24 ? " (+1)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
