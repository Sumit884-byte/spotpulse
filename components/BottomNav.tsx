"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { ClipboardCheck, Flame, Hand, Navigation } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "Heatmap", hint: "Live demand by zone", icon: Flame },
  { href: "/plan", label: "Park", hint: "Ranked spots for you", icon: Navigation },
  { href: "/log", label: "Shift log", hint: "Your private heatmap", icon: ClipboardCheck },
  { href: "/request", label: "Diners", hint: "Request a truck", icon: Hand },
];

/**
 * App navigation, one component for every size:
 * - phones (< md): floating bottom tab bar, thumb reachable
 * - tablets (md): 88px icon rail on the left
 * - desktop (lg+): 256px sidebar with brand and descriptions
 */
export default function BottomNav() {
  const path = usePathname();
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <>
      {/* ── Phones: bottom tab bar ── */}
      <nav
        className="fixed inset-x-0 bottom-0 z-[1000] px-3 md:hidden"
        style={{ paddingBottom: "max(10px, env(safe-area-inset-bottom))" }}
        aria-label="Main"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4 gap-1 rounded-3xl border bg-card/80 p-1.5 shadow-[0_10px_40px_rgb(0_0_0/0.6)] backdrop-blur-xl">
          {TABS.map((t) => {
            const active = isActive(t.href);
            const Icon = t.icon;
            return (
              <li key={t.href} className="relative">
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-2xl bg-primary"
                    transition={{ type: "spring", stiffness: 500, damping: 38 }}
                  />
                )}
                <Link
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold transition-colors",
                    active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-5" strokeWidth={active ? 2.6 : 2} />
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* ── Tablet & desktop: side rail / sidebar ── */}
      <nav
        className="fixed inset-y-0 left-0 z-[1000] hidden w-[88px] flex-col border-r bg-card/70 px-2.5 py-5 backdrop-blur-xl md:flex lg:w-64 lg:px-4 lg:py-6"
        aria-label="Main"
      >
        <Link href="/" className="mb-7 flex items-center justify-center gap-3 lg:justify-start lg:px-2" aria-label="SpotPulse home">
          <img src="/icon.svg" alt="" className="size-10 rounded-xl" />
          <span className="hidden leading-tight lg:block">
            <span className="block text-lg font-bold tracking-tight">SpotPulse</span>
            <span className="block text-xs font-medium text-muted-foreground">Demand for food trucks</span>
          </span>
        </Link>

        <ul className="flex flex-col gap-1.5">
          {TABS.map((t) => {
            const active = isActive(t.href);
            const Icon = t.icon;
            return (
              <li key={t.href} className="relative">
                {active && (
                  <motion.span
                    layoutId="rail-pill"
                    className="absolute inset-0 rounded-2xl bg-primary"
                    transition={{ type: "spring", stiffness: 500, damping: 38 }}
                  />
                )}
                <Link
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-16 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold transition-colors lg:h-14 lg:flex-row lg:justify-start lg:gap-3 lg:px-3.5 lg:text-[15px]",
                    active ? "text-primary-foreground" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                  )}
                >
                  <Icon className="size-5 shrink-0" strokeWidth={active ? 2.6 : 2} />
                  <span className="lg:flex lg:flex-col lg:leading-tight">
                    {t.label}
                    <span className={cn("hidden text-xs font-medium lg:block", active ? "text-primary-foreground/75" : "text-muted-foreground")}>
                      {t.hint}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-auto hidden rounded-2xl border bg-background/50 p-3.5 text-xs leading-relaxed text-muted-foreground lg:block">
          <span className="font-semibold text-foreground">Austin, TX</span> · scores blend venue busyness, street context, local events and diner requests.
        </div>
      </nav>
    </>
  );
}
