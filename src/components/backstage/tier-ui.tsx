"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import type { TierKey } from "@/lib/organizer-profile";

// Warna medali tier. Nilai warna berasal dari token (warning = oranye, muted-foreground = silver, highlight = emas).
const MEDAL: Record<TierKey, { ring: string; face: string; ribbon: string }> = {
  business: { ring: "text-warning", face: "text-warning/70", ribbon: "text-primary" },
  pro: { ring: "text-muted-foreground", face: "text-muted-foreground/50", ribbon: "text-info" },
  elite: { ring: "text-highlight", face: "text-highlight/70", ribbon: "text-primary" },
};

/** Medali tier: Business oranye, Pro silver, Elite emas. */
export function TierMedal({ tier, className }: { tier: TierKey; className?: string }) {
  const c = MEDAL[tier];
  const id = useId();
  return (
    <svg viewBox="0 0 48 56" className={cn("h-auto shrink-0", className)} aria-hidden>
      <defs>
        <clipPath id={`${id}-c`}>
          <circle cx="24" cy="34" r="17" />
        </clipPath>
      </defs>
      <path d="M14 2h8l6 14h-8L14 2Z" className={cn("fill-current", c.ribbon)} />
      <path d="M34 2h-8l-6 14h8l6-14Z" className={cn("fill-current opacity-80", c.ribbon)} />
      <circle cx="24" cy="34" r="19" className={cn("fill-current", c.ring)} />
      <circle cx="24" cy="34" r="14" className={cn("fill-current", c.face)} />
      <g clipPath={`url(#${id}-c)`}>
        <path d="M6 22 40 50" className="stroke-background/40" strokeWidth="5" />
      </g>
      <path
        d="m24 25.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8 2.6-5.3Z"
        className="fill-background"
      />
    </svg>
  );
}

/** Progress bar tier (biru → pink). */
export function TierProgress({ value, className, onDark = false }: { value: number; className?: string; onDark?: boolean }) {
  const pct = Math.min(100, Math.max(0, value * 100));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn("h-2 w-full overflow-hidden rounded-full", onDark ? "bg-background/30" : "bg-muted", className)}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-500", onDark ? "bg-background" : "bg-gradient-to-r from-info to-primary")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
