"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Hand, LocateFixed, Share2, ThumbsUp } from "lucide-react";
import type { Cuisine, DinerRequest, WindowId } from "@/lib/types";
import { CITY, CUISINES, WINDOWS, cuisineEmoji } from "@/lib/constants";
import { distanceKm, getPosition, useVoted } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Screen, SectionLabel } from "@/components/sp";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { AnimatedGradientText } from "@/components/ui/animated-gradient-text";
import { BlurFade } from "@/components/ui/blur-fade";
import { MagicCard } from "@/components/ui/magic-card";
import { NumberTicker } from "@/components/ui/number-ticker";
import { ShimmerButton } from "@/components/ui/shimmer-button";

const PickMap = dynamic(() => import("@/components/maps/PickMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-secondary/40" />,
});

export default function RequestPage() {
  const [requests, setRequests] = useState<DinerRequest[]>([]);
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [flyTo, setFlyTo] = useState<{ lat: number; lng: number } | null>(null);
  const [cuisine, setCuisine] = useState<Cuisine | "">("");
  const [win, setWin] = useState<WindowId | "">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [voted, setVoted] = useVoted();
  const [qr, setQr] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState("");

  useEffect(() => {
    fetch("/api/requests")
      .then((r) => r.json())
      .then((j) => setRequests(j.requests ?? []))
      .catch(() => {});
    const url = `${window.location.origin}/request`;
    setShareUrl(url);
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#07080b", light: "#ffffff" } })
      .then(setQr)
      .catch(() => {});
  }, []);

  async function locate() {
    setLocating(true);
    try {
      const p = await getPosition();
      setPin(p);
      setFlyTo(p);
    } catch (e) {
      toast.error(`${(e as Error).message}. Tap the map instead.`);
    } finally {
      setLocating(false);
    }
  }

  async function submit() {
    if (!pin) return toast.warning("Tap the map (or use your location) to drop a pin.");
    if (!cuisine) return toast.warning("Pick what you're craving.");
    setBusy(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...pin, cuisine, window: win || undefined, note: note.trim() || undefined }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Something went wrong");
      setRequests((prev) => [j, ...prev]);
      setVoted((v) => [...v, j.id]);
      setNote("");
      toast.success("Request sent!", { description: "Vendors nearby will see it on their demand map." });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function upvote(id: string) {
    if (voted.includes(id)) return;
    setVoted((v) => [...v, id]);
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, votes: r.votes + 1 } : r)));
    const res = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upvote", id }),
    }).catch(() => null);
    if (!res?.ok) {
      setVoted((v) => v.filter((x) => x !== id));
      setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, votes: r.votes - 1 } : r)));
      toast.error("Couldn't record your vote");
    }
  }

  const ref = pin ?? CITY.center;
  const nearby = useMemo(
    () =>
      requests
        .map((r) => ({ r, d: distanceKm(ref, r) }))
        .filter((x) => x.d < 3)
        .sort((a, b) => b.r.votes - a.r.votes || a.d - b.d)
        .slice(0, 8),
    [requests, ref.lat, ref.lng], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const totalVotes = requests.reduce((a, r) => a + r.votes, 0);

  async function share() {
    if (navigator.share) await navigator.share({ title: "Request a food truck", url: shareUrl }).catch(() => {});
    else {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied");
    }
  }

  return (
    <Screen>
      <div className="lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-12">
      {/* left on desktop: intro + map (sticky) */}
      <div className="lg:sticky lg:top-10">
      <BlurFade delay={0.02}>
        <div className="mb-3 inline-flex items-center rounded-full border border-request/30 bg-request/10 px-3 py-1">
          <AnimatedGradientText colorFrom="#ff4fd8" colorTo="#ffd60a" className="text-xs font-semibold tracking-[0.12em] uppercase">
            For diners · no account needed
          </AnimatedGradientText>
        </div>
        <h1 className="text-[2rem] leading-[1.05] font-bold tracking-tight lg:text-[2.75rem]">Want a food truck here?</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          Drop a pin and tell local vendors what you&apos;re craving.{" "}
          {totalVotes > 0 && (
            <>
              <NumberTicker value={totalVotes} className="font-semibold text-foreground dark:text-foreground" /> votes this week.
            </>
          )}
        </p>
      </BlurFade>

      <BlurFade delay={0.08}>
        <div className="relative mt-5 h-72 overflow-hidden rounded-[1.75rem] border md:h-96 lg:h-[min(600px,calc(100dvh-260px))]">
          <PickMap pin={pin} onPick={setPin} requests={requests} flyTo={flyTo} />
          <Button onClick={locate} disabled={locating} size="lg" variant="outline" className="absolute top-3 right-3 z-[500] rounded-xl bg-card/90 backdrop-blur-xl">
            <LocateFixed className={locating ? "animate-pulse" : ""} /> My location
          </Button>
          {!pin && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 z-[500] text-center">
              <span className="rounded-full border bg-card/90 px-3.5 py-1.5 text-sm font-medium backdrop-blur">Tap the map to drop a pin</span>
            </div>
          )}
        </div>
      </BlurFade>

      </div>

      {/* right on desktop: the request form, nearby upvotes and the QR card */}
      <div className="space-y-7 pt-7 lg:pt-0">
        <BlurFade delay={0.12}>
          <SectionLabel>I&apos;m craving</SectionLabel>
          <ToggleGroup type="single" value={cuisine} onValueChange={(v) => setCuisine(v as Cuisine | "")} className="grid w-full grid-cols-3" spacing={2}>
            {CUISINES.map((c) => (
              <ToggleGroupItem
                key={c.id}
                value={c.id}
                variant="chip"
                size="xl"
                className="h-[4.25rem] w-full min-w-0 flex-col gap-1 px-1 text-[13px] data-[state=on]:border-request data-[state=on]:bg-request data-[state=on]:text-black data-[state=on]:hover:bg-request"
              >
                <span className="text-[1.4rem] leading-none">{c.emoji}</span>
                {c.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </BlurFade>

        <BlurFade delay={0.16}>
          <SectionLabel>When? · optional</SectionLabel>
          <ToggleGroup
            type="single"
            value={win}
            onValueChange={(v) => setWin(v as WindowId | "")}
            className="no-scrollbar -mx-4 flex w-auto justify-start overflow-x-auto px-4"
            spacing={2}
          >
            {WINDOWS.map((w) => (
              <ToggleGroupItem key={w.id} value={w.id} variant="chip" className="h-11 shrink-0 rounded-xl px-4 text-sm font-semibold">
                {w.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </BlurFade>

        <BlurFade delay={0.2} className="space-y-3">
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={140}
            placeholder="Note for vendors (optional) — e.g. by the north entrance"
            className="h-12 rounded-xl bg-card px-4 text-[15px]"
          />
          <ShimmerButton
            onClick={submit}
            disabled={busy}
            background="var(--request)"
            shimmerColor="#ffffff"
            borderRadius="18px"
            className="h-16 w-full text-lg font-bold text-black shadow-[0_10px_40px_rgb(255_79_216/0.3)] disabled:opacity-70 dark:text-black"
          >
            <Hand className="mr-2 size-5" />
            {busy ? "Sending…" : "I want food here"}
          </ShimmerButton>
        </BlurFade>

        <BlurFade delay={0.24}>
          <SectionLabel>Upvote requests {pin ? "near your pin" : "downtown"}</SectionLabel>
          {nearby.length === 0 ? (
            <Card className="p-5 text-sm text-muted-foreground">No requests here yet — be the first.</Card>
          ) : (
            <div className="space-y-2">
              {nearby.map(({ r, d }) => {
                const did = voted.includes(r.id);
                return (
                  <div key={r.id} className="flex items-center gap-3 rounded-2xl border bg-card p-3">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-secondary text-2xl">{cuisineEmoji(r.cuisine)}</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold capitalize">
                        {r.cuisine}
                        {r.window ? <span className="font-normal text-muted-foreground"> · {WINDOWS.find((w) => w.id === r.window)?.label}</span> : ""}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`} away{r.note ? ` · “${r.note}”` : ""}
                      </div>
                    </div>
                    <Button
                      onClick={() => upvote(r.id)}
                      disabled={did}
                      variant={did ? "default" : "outline"}
                      size="lg"
                      className={cn("h-12 min-w-16 rounded-xl font-bold tabular disabled:opacity-100", did && "bg-request text-black hover:bg-request")}
                      aria-label={`Upvote ${r.cuisine} request`}
                    >
                      <ThumbsUp className={did ? "fill-current" : ""} /> {r.votes}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </BlurFade>

        <BlurFade delay={0.28}>
          <MagicCard className="rounded-[1.75rem]" mode="orb" glowFrom="#ff4fd8" glowTo="#ffd60a">
            <div className="flex items-center gap-4 p-5">
              {qr ? <img src={qr} alt="QR code linking to the request page" className="size-28 rounded-xl" /> : <div className="size-28 rounded-xl bg-secondary" />}
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold tracking-tight">Share with your block</h2>
                <p className="mt-1 text-sm text-muted-foreground">Print it for a lobby, campus board or elevator.</p>
                <Button onClick={share} size="lg" variant="secondary" className="mt-3 w-full rounded-xl">
                  <Share2 /> Share link
                </Button>
              </div>
            </div>
          </MagicCard>
        </BlurFade>
      </div>
      </div>
    </Screen>
  );
}
