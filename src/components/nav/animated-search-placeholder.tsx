"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { apiGet } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";

/** Jumlah judul yang diputar bergantian (event terdekat dulu, urutan dari GET /concerts). */
const MAX_PHRASES = 8;

/**
 * Judul event untuk placeholder: diambil langsung dari GET /concerts (bukan daftar tetap),
 * jadi selalu mengikuti event yang sedang dijual. Duplikat & judul kosong dibuang.
 */
async function fetchTitles(): Promise<string[]> {
  const data = await apiGet<unknown>("/concerts");
  const list = Array.isArray(data) ? data : [];
  const titles = list
    .map((c) => (c && typeof c === "object" ? String((c as { title?: unknown }).title ?? "").trim() : ""))
    .filter(Boolean);
  return [...new Set(titles)].slice(0, MAX_PHRASES);
}

export default function AnimatedSearchPlaceholder({ active }: { active: boolean }) {
  const t = useTranslations("Search");
  const titles = useApiResource("search-placeholder-titles", fetchTitles);
  const phrases = titles.data ?? [];
  const count = phrases.length;
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<"in" | "out">("in");

  useEffect(() => {
    if (!active || count < 2) return;
    let swap: ReturnType<typeof setTimeout> | undefined;
    const id = setInterval(() => {
      setPhase("out");
      swap = setTimeout(() => {
        setIdx((p) => (p + 1) % count);
        setPhase("in");
      }, 220);
    }, 2600);
    return () => {
      clearInterval(id);
      clearTimeout(swap);
    };
  }, [active, count]);

  if (!active) return null;
  // belum ada data (loading / gagal / belum ada event): cukup "Cari event", tanpa judul contoh
  const phrase = count ? phrases[idx % count] : "";

  return (
    <span className="pointer-events-none flex items-center truncate text-sm">
      <span className="shrink-0 whitespace-pre font-normal text-muted-foreground/80">{`${t("placeholderPrefix")} `}</span>
      <span
        className={`truncate font-bold text-foreground transition-all duration-200 ${phase === "in" ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0"}`}
      >
        {phrase}
      </span>
    </span>
  );
}
