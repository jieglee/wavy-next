"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ymd } from "@/lib/event-search";
import { cn } from "@/lib/utils";

/** Kalender satu bulan untuk "Pilih Tanggal" di filter tanggal (Senin di kolom pertama). */
export function MonthCalendar({ value, onPick }: { value: string; onPick: (day: string) => void }) {
  const t = useTranslations("ConcertsExplore.filters");
  const locale = useLocale();
  const intl = locale === "en" ? "en-GB" : "id-ID";
  const start = value ? new Date(`${value}T00:00:00`) : new Date();
  const [view, setView] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const today = ymd(new Date());

  const first = new Date(view.y, view.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 1 + i).toLocaleDateString(intl, { weekday: "short" })
  );
  const move = (d: number) => setView(({ y, m }) => ({ y: m + d < 0 ? y - 1 : m + d > 11 ? y + 1 : y, m: (m + d + 12) % 12 }));
  const navBtn = "flex size-8 items-center justify-center rounded-lg text-foreground hover:bg-muted";

  return (
    <div className="px-1 pb-1 pt-2">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => move(-1)} aria-label={t("prevMonth")} className={navBtn}>
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <span className="text-sm font-semibold text-foreground">
          {first.toLocaleDateString(intl, { month: "long", year: "numeric" })}
        </span>
        <button type="button" onClick={() => move(1)} aria-label={t("nextMonth")} className={navBtn}>
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {weekdays.map((w) => (
          <span key={w} className="py-1 text-[11px] font-medium uppercase text-muted-foreground">
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          if (d === null) return <span key={`x${i}`} />;
          const key = ymd(new Date(view.y, view.m, d));
          const selected = key === value;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onPick(key)}
              aria-pressed={selected}
              aria-label={key}
              className={cn(
                "mx-auto flex size-9 items-center justify-center rounded-lg text-sm transition-colors",
                selected
                  ? "bg-info font-semibold text-info-foreground"
                  : key === today
                    ? "font-semibold text-info hover:bg-info-subtle"
                    : "text-foreground hover:bg-muted"
              )}
            >
              {d}
            </button>
          );
        })}
      </div>
    </div>
  );
}
