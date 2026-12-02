"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { WavyIcon } from "@/components/landing/wavy-icon";
import { cn } from "@/lib/utils";

// Header + stepper checkout, dipakai halaman checkout (langkah 1-3) dan halaman bayar simulasi (langkah 4).
const STEP_KEYS = ["category", "personal", "confirm", "pay"] as const;

function CheckoutStepper({ step = 1 }: { step?: number }) {
  const t = useTranslations("Checkout.steps");
  return (
    <ol className="hidden items-center gap-2 md:flex" aria-label={t("label")}>
      {STEP_KEYS.map((key, i) => {
        const n = i + 1;
        const active = n === step;
        const done = n < step;
        return (
          <li key={key} className="flex items-center gap-2" aria-current={active ? "step" : undefined}>
            <span
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs font-bold leading-none",
                done
                  ? "bg-primary text-primary-foreground"
                  : active
                    ? "border-2 border-primary bg-background text-primary"
                    : "border-2 border-input bg-background text-muted-foreground/70"
              )}
            >
              {done ? <Check className="h-4 w-4" strokeWidth={3} /> : n}
            </span>
            <span className={cn("text-sm font-semibold", done || active ? "text-foreground" : "text-muted-foreground/70")}>
              {t(key)}
            </span>
            {i < STEP_KEYS.length - 1 && <span className="mx-1 h-px w-4 bg-input" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

export function CheckoutHeader({ step }: { step: number }) {
  const t = useTranslations("Checkout");
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <WavyIcon size={26} />
          <span className="font-display text-xl font-bold tracking-tight text-foreground">Wavy</span>
        </Link>
        <CheckoutStepper step={step} />
        <span className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground md:hidden">
          {t("stepOf", { step, total: STEP_KEYS.length })}
        </span>
      </div>
    </header>
  );
}
