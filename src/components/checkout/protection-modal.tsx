"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Check, Info, ShieldCheck, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe";
import type { ProtectionPackage } from "@/lib/payment-config";
import { cn } from "@/lib/utils";

// warna per paket hanya di ikon & penanda pilihan: Pasti biru, Aman oranye, Tenang hijau
const TONE: Record<ProtectionPackage, string> = {
  pasti: "bg-info-subtle text-info",
  aman: "bg-warning/10 text-warning",
  tenang: "bg-success/10 text-success",
};

/** "Rp. 5.000" seperti referensi */
const rupiah = (n: number) => `Rp. ${n.toLocaleString("id-ID")}`;

/**
 * Modal pilih paket proteksi (Wavy Plus Protection). Pilihan langsung dipakai checkout (ringkasan & Grand Total
 * dihitung ulang lewat previewFees); menutup modal tidak mengubah pilihan. "Lanjutkan Tanpa Asuransi" = tanpa paket.
 * Ditutup lewat X, Escape, atau klik di luar; halaman di belakang inert dan tidak bisa di-scroll selama terbuka.
 */
export function ProtectionModal({
  packages,
  selected,
  onSelect,
  onClose,
}: {
  packages: { id: ProtectionPackage; price: number }[];
  selected: ProtectionPackage | null;
  onSelect: (p: ProtectionPackage | null) => void;
  onClose: () => void;
}) {
  const t = useTranslations("Protection");
  const reduce = useReducedMotionSafe();
  const overlayRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // identitas onClose bisa berubah tiap render; efek setup modal cukup sekali
  const closeOnEscape = useEffectEvent(() => onClose());

  useEffect(() => {
    const overlay = overlayRef.current;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const others = [...document.body.children].filter((c): c is HTMLElement => c !== overlay && c instanceof HTMLElement && !c.inert);
    others.forEach((c) => (c.inert = true));
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeOnEscape();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      others.forEach((c) => (c.inert = false));
      document.body.style.overflow = overflow;
      trigger?.focus();
    };
  }, []);

  if (typeof document === "undefined") return null;
  const fade = reduce ? { duration: 0 } : { duration: 0.22, ease: "easeOut" as const };

  return createPortal(
    <motion.div
      ref={overlayRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={fade}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-foreground/55 backdrop-blur-[2px] sm:items-center sm:p-6"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="protection-title"
        aria-describedby="protection-desc"
        initial={{ opacity: 0, scale: reduce ? 1 : 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={fade}
        className="flex max-h-[92dvh] w-full max-w-[980px] flex-col overflow-hidden rounded-t-2xl bg-background shadow-2xl shadow-foreground/20 sm:max-h-[88dvh] sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-7 sm:py-5">
          <div className="min-w-0">
            <h2 id="protection-title" className="font-display text-lg font-bold text-foreground sm:text-xl">
              {t("title")}
            </h2>
            <p id="protection-desc" className="mt-1 max-w-[720px] text-sm leading-relaxed text-muted-foreground">
              {t("description")}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="-mr-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-surface hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info/40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7 sm:py-6">
          <p className="mb-4 flex items-start gap-2 rounded-lg border border-primary-glow/25 bg-primary-glow/5 px-3.5 py-2.5 text-xs leading-relaxed text-foreground/85">
            <Info aria-hidden className="mt-px h-4 w-4 shrink-0 text-primary-glow" />
            {t("demoNotice")}
          </p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {packages.map((p) => {
              const active = p.id === selected;
              const name = t(`packages.${p.id}.name`);
              const items = t.raw(`packages.${p.id}.items`) as string[];
              return (
                <article
                  key={p.id}
                  className={cn(
                    "flex flex-col rounded-2xl border bg-background p-4 transition duration-200 sm:p-5",
                    active
                      ? "border-info shadow-md shadow-info/10 ring-1 ring-info"
                      : "border-border shadow-sm hover:-translate-y-0.5 hover:shadow-md motion-reduce:hover:translate-y-0"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span aria-hidden className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", TONE[p.id])}>
                      <ShieldCheck className="h-5 w-5" />
                    </span>
                    <h3 className="font-display text-base font-bold leading-snug text-foreground">{name}</h3>
                  </div>

                  <div className="mt-4 flex-1 rounded-xl bg-surface px-3.5 py-3">
                    <p className="text-xs font-semibold text-foreground">{t("coverage")}</p>
                    <ol className="mt-2 space-y-1.5">
                      {items.map((item, i) => (
                        <li key={i} className="flex gap-2 text-xs leading-relaxed text-foreground/85">
                          <span className="font-mono font-semibold text-muted-foreground">{i + 1}.</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-2.5 text-xs text-muted-foreground">{t("otherBenefits")}</p>
                    <Link href="/terms" target="_blank" className="mt-1 inline-block text-xs font-bold text-info hover:underline">
                      {t("terms")}
                    </Link>
                  </div>

                  <p className="mt-4 font-display text-xl font-bold text-foreground">{rupiah(p.price)}</p>
                  <button
                    type="button"
                    aria-pressed={active}
                    aria-label={active ? `${name}: ${t("chosen")}` : t("choosePackage", { name })}
                    onClick={() => onSelect(p.id)}
                    className={cn(
                      "mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition active:scale-[0.98] motion-reduce:active:scale-100",
                      active
                        ? "bg-info text-info-foreground"
                        : "border border-info bg-background text-info hover:bg-info-subtle"
                    )}
                  >
                    {active ? (
                      <>
                        {t("chosen")}
                        <Check className="h-4 w-4" strokeWidth={3} />
                      </>
                    ) : (
                      t("choose")
                    )}
                  </button>
                </article>
              );
            })}
          </div>

          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => {
                onSelect(null);
                onClose();
              }}
              className="h-11 w-full rounded-xl border border-input bg-background px-6 text-sm font-semibold text-foreground transition hover:bg-surface active:scale-[0.98] motion-reduce:active:scale-100 sm:w-auto sm:min-w-[280px]"
            >
              {t("withoutInsurance")}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
