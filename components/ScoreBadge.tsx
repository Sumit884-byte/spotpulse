"use client";

import { NumberTicker } from "@/components/ui/number-ticker";
import { scoreColor, scoreLabel, scoreTextColor } from "@/lib/constants";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-11 rounded-xl text-base",
  md: "size-16 rounded-2xl text-2xl",
  lg: "size-20 rounded-[1.4rem] text-[2rem]",
};

/** Demand Score badge: heat-coloured tile with an animated count-up. */
export default function ScoreBadge({
  score,
  size = "md",
  showLabel = size !== "sm",
  animate = true,
}: {
  score: number;
  size?: keyof typeof SIZES;
  showLabel?: boolean;
  animate?: boolean;
}) {
  const bg = scoreColor(score);
  const fg = scoreTextColor(score);
  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <div
        className={cn("relative flex items-center justify-center font-extrabold tracking-tight tabular", SIZES[size])}
        style={{ background: bg, color: fg, boxShadow: `0 0 0 1px rgb(255 255 255 / 0.12) inset, 0 8px 28px ${bg}55` }}
        aria-label={`Demand score ${score} of 100`}
      >
        {animate ? <NumberTicker key={score} value={score} startValue={Math.max(0, score - 25)} className="tracking-tight text-current dark:text-current" /> : score}
      </div>
      {showLabel && (
        <span className="text-[11px] font-bold tracking-[0.12em] uppercase" style={{ color: bg }}>
          {scoreLabel(score)}
        </span>
      )}
    </div>
  );
}
