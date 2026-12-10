"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { WavyIcon } from "@/components/landing/wavy-icon";
import { LocaleToggle } from "@/components/i18n/locale-switcher";
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe";
import { siteImage } from "@/lib/site-assets";

// Bagian bersama alur beli: header checkout (Pilih Tiket, Detail Pesanan, halaman bayar) dan modal waktu habis.

export function CheckoutTopBar() {
  return (
    <header className="sticky top-0 z-50 h-16 shrink-0 border-b border-border bg-background">
      <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-16">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <WavyIcon size={28} />
          <span className="font-display text-2xl font-bold tracking-tight text-foreground">Wavy</span>
        </Link>
        <LocaleToggle />
      </div>
    </header>
  );
}

export /**
 * Modal waktu pemesanan habis (gaya Loket): ilustrasi di atas, judul, deskripsi, satu tombol biru.
 * Tidak bisa ditutup lewat overlay / Escape; halaman di belakang `inert` (klik, Tab, screen reader) selama modal terbuka.
 * Dirender lewat portal langsung di <body> supaya semua elemen lain bisa ditandai inert. Tombol hanya bisa ditekan sekali.
 */
function TimeUpModal({ onRestart }: { onRestart: () => void }) {
  const tl = useTranslations("Checkout.layout");
  const reduce = useReducedMotionSafe();
  const btnRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const overlay = overlayRef.current;
    // semua anak <body> selain modal: tidak bisa diklik/difokus; scroll halaman dikunci
    const others = [...document.body.children].filter((c): c is HTMLElement => c !== overlay && c instanceof HTMLElement && !c.inert);
    others.forEach((c) => (c.inert = true));
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    btnRef.current?.focus();
    return () => {
      others.forEach((c) => (c.inert = false));
      document.body.style.overflow = overflow;
    };
  }, []);

  // hanya tampil di klien (waktu habis dihitung dari sessionStorage/server setelah mount)
  if (typeof document === "undefined") return null;
  const fade = reduce ? { duration: 0 } : { duration: 0.25, ease: "easeOut" as const };
  return createPortal(
    <motion.div
      ref={overlayRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={fade}
      className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-foreground/55 px-5 py-6 backdrop-blur-[2px]"
    >
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="co-timeup-title"
        aria-describedby="co-timeup-desc"
        initial={{ opacity: 0, scale: reduce ? 1 : 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={fade}
        className="w-full max-w-[540px] rounded-2xl bg-background px-5 pb-6 pt-5 text-center shadow-2xl shadow-foreground/20 sm:px-10 sm:pb-9 sm:pt-8"
      >
        <motion.div
          initial={{ opacity: 0, y: reduce ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduce ? { duration: 0 } : { duration: 0.3, delay: 0.08, ease: "easeOut" }}
          className="mx-auto w-full max-w-[400px]"
        >
          <Image
            src={siteImage("banner/waktu-habis-1")}
            alt=""
            width={1536}
            height={1024}
            sizes="(min-width: 640px) 400px, 85vw"
            preload
            className="h-auto w-full object-contain"
          />
        </motion.div>
        <h2 id="co-timeup-title" className="mt-4 font-display text-[22px] font-bold leading-tight text-foreground sm:mt-5 sm:text-[26px]">
          {tl("expiredTitle")}
        </h2>
        <p id="co-timeup-desc" className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          {tl("expiredDesc")}
        </p>
        <button
          ref={btnRef}
          type="button"
          disabled={leaving}
          onClick={() => {
            if (leaving) return;
            setLeaving(true);
            onRestart();
          }}
          className="mt-6 h-[54px] w-full rounded-xl bg-info px-6 text-[15px] font-semibold text-info-foreground transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info/40 focus-visible:ring-offset-2 disabled:opacity-70 sm:mt-7 sm:w-auto sm:min-w-[320px]"
        >
          {tl("expiredCta")}
        </button>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
