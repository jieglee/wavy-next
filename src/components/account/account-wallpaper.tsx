"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAccountData } from "./account-data";

/**
 * Wallpaper dasbor (DESIGN.md §2.6): latar netral hangat (terang) / abu gelap (gelap). Poster konser terdekat milik
 * user hanya jejak samar: blur besar, desaturasi, opacity rendah, lalu ditutup scrim tebal supaya UI tetap netral.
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
            animate={{ opacity: 0.45 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
            className="absolute inset-0 h-full w-full scale-125 object-cover blur-[120px] saturate-50"
          />
        )}
      </AnimatePresence>
      <div className="absolute inset-0 bg-scrim" />
    </div>
  );
}
