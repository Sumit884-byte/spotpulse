"use client";

import { Progress } from "@/components/ui/progress";
import { BlurFade } from "@/components/ui/blur-fade";
import { cn } from "@/lib/utils";

export function SectionLabel({ children, className, action }: { children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <div className={cn("mb-2.5 flex items-center justify-between", className)}>
      <h2 className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, eyebrowClass }: { eyebrow: React.ReactNode; title: string; subtitle?: string; eyebrowClass?: string }) {
  return (
    <BlurFade delay={0.02}>
      <header className="mb-6">
        <div className={cn("mb-2 text-xs font-semibold tracking-[0.14em] uppercase", eyebrowClass ?? "text-primary")}>{eyebrow}</div>
        <h1 className="text-[2rem] leading-[1.05] font-bold tracking-tight text-balance lg:text-[2.75rem]">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] text-muted-foreground text-pretty lg:text-base">{subtitle}</p>}
      </header>
    </BlurFade>
  );
}

export function SignalBar({ label, value, color, icon }: { label: string; value: number; color: string; icon?: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
          {icon}
          {label}
        </span>
        <span className="font-semibold tabular">{Math.round(value)}</span>
      </div>
      <Progress value={Math.max(3, Math.min(100, value))} className="h-2" indicatorStyle={{ background: color }} />
    </div>
  );
}

/**
 * Screen wrapper with the ambient heat glow and nav-safe padding.
 * Content is a phone-width column on mobile, wider on tablet, and a 2-column-ready
 * container on desktop (pages lay out their own `lg:` grid inside it).
 */
export function Screen({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <main
      className={cn("sp-aurora pb-nav min-h-dvh px-4 md:px-8 md:pt-10! lg:px-12 lg:pt-12!", className)}
      style={{ paddingTop: "max(24px, env(safe-area-inset-top))" }}
    >
      <div className="mx-auto w-full max-w-xl md:max-w-2xl lg:max-w-6xl">{children}</div>
    </main>
  );
}
