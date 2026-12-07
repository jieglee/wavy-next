"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAccountData } from "./account-data";

/**
 * Wallpaper dasbor (DESIGN.md §2.6): poster konser terdekat milik user, di-blur besar lalu ditutup scrim
 * (gelap di dark mode, terang di light mode) supaya kaca sidebar & kartu terasa macOS.
 * Tanpa tiket mendatang / gambar gagal -> gradient maroon kalem (token wallpaper-from/to).
 */
export function AccountWallpaper() {
  const { nextTicket } = useAccountData();
  const src = nextTicket?.poster_url?.trim() || null;
  const [failed, setFailed] = useState<string | null>(null);
  const show = src && failed !== src ? src : null;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-linear-to-br from-wallpaper-from to-wallpaper-to">
      <AnimatePresence>
        {show && (
          <motion.img
            key={show}
            src={show}
            alt=""
            onError={() => setFailed(show)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
            className="absolute inset-0 h-full w-full scale-125 object-cover blur-[90px] saturate-150"
          />
        )}
      </AnimatePresence>
      <div className="absolute inset-0 bg-scrim" />
    </div>
  );
}
