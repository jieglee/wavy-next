"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { BadgeCheck, Clock3, ShieldAlert, ShieldQuestion } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LegalStatus } from "@/lib/backstage-finance";

/** Kartu putih bergaya Wavy (radius xl, shadow halus) untuk halaman Rekening & Informasi Legal. */
export function FinanceCard({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("rounded-2xl border border-border bg-background p-4 shadow-sm sm:p-6", className)}>{children}</section>;
}

/** Ikon bulat bergradasi pink → ungu (aksen Wavy). */
export function GradientIcon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-glow text-primary-foreground shadow-md shadow-primary/20",
        className
      )}
    >
      {children}
    </span>
  );
}

export const fieldInput =
  "w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-info focus:ring-2 focus:ring-info/20 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";

/** Label + input + helper/error. `htmlFor` wajib sama dengan id input di dalamnya. */
export function Field({
  id,
  label,
  required,
  helper,
  error,
  counter,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  helper?: string;
  error?: string;
  counter?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-foreground">
        {label}
        {required && (
          <span className="ml-0.5 text-primary" aria-hidden>
            *
          </span>
        )}
      </label>
      {children}
      {(error || helper || counter) && (
        <div className="mt-1.5 flex items-start justify-between gap-3 text-xs leading-5">
          {error ? (
            <p id={`${id}-error`} className="text-destructive">
              {error}
            </p>
          ) : (
            <p id={`${id}-help`} className="text-muted-foreground">
              {helper}
            </p>
          )}
          {counter && <span className="shrink-0 font-mono text-muted-foreground">{counter}</span>}
        </div>
      )}
    </div>
  );
}

/** Status dokumen legal dari backend. */
export function LegalStatusBadge({ status, className }: { status: LegalStatus; className?: string }) {
  const t = useTranslations("Backstage.legal.status");
  const map = {
    unverified: { icon: ShieldQuestion, cls: "border-border bg-muted text-muted-foreground" },
    pending: { icon: Clock3, cls: "border-info/30 bg-info-subtle text-info" },
    verified: { icon: BadgeCheck, cls: "border-success/30 bg-success/10 text-success" },
    needs_revision: { icon: ShieldAlert, cls: "border-warning/30 bg-warning/10 text-warning" },
  }[status];
  const Icon = map.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold", map.cls, className)}>
      <Icon className="size-3.5" aria-hidden />
      {t(status)}
    </span>
  );
}
