"use client";

import { createContext, useContext, type ReactNode } from "react";
import { motion, type Variants } from "motion/react";
import { cn } from "@/lib/utils";

/** Aksi shell yang dipakai halaman (tombol search & notifikasi di header halaman). */
export type AccountUi = { openPalette: () => void; openNotifications: () => void };
export const AccountUiContext = createContext<AccountUi | null>(null);
export function useAccountUi() {
  const v = useContext(AccountUiContext);
  if (!v) throw new Error("useAccountUi harus di dalam AccountShell");
  return v;
}

export const SPRING = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 } as const;

/** Stagger halus untuk kartu yang muncul bertahap. MotionConfig reducedMotion="user" mematikan geraknya. */
export const staggerParent: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } } };
export const staggerChild: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } },
};

/** Kartu kaca terang/gelap di atas wallpaper. Tanpa transparansi (preferensi sistem) -> solid. */
export const glassCard =
  "rounded-[18px] border border-glass-border bg-glass shadow-sm shadow-foreground/[0.03] backdrop-blur-xl backdrop-saturate-150 reduce-transparency:bg-card reduce-transparency:backdrop-blur-none";

export function GlassCard({
  children,
  className,
  as = "section",
  ...rest
}: { children: ReactNode; className?: string; as?: "section" | "div" | "article" } & React.HTMLAttributes<HTMLElement>) {
  const Tag = motion[as];
  return (
    <Tag variants={staggerChild} className={cn(glassCard, className)} {...(rest as object)}>
      {children}
    </Tag>
  );
}

/** Judul kecil di dalam kartu. */
export function CardTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[15px] font-semibold tracking-tight text-foreground">{children}</h2>
      {action}
    </div>
  );
}
