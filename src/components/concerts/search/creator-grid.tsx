"use client";

import { CalendarDays } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Creator } from "@/lib/event-search";

/** Grid Event Creator ala LOKET: logo (inisial), nama, deskripsi singkat, jumlah event. */
export function CreatorGrid({ creators, onOpen }: { creators: Creator[]; onOpen: (id: number) => void }) {
  const t = useTranslations("ConcertsExplore.creators");
  const tc = useTranslations("EventCategories");

  const describe = (c: Creator) => {
    const cats = c.categories.slice(0, 2).map((s) => tc(`names.${s}`));
    const cities = c.cities.slice(0, 2);
    if (cats.length && cities.length) return t("descBoth", { categories: cats.join(", "), cities: cities.join(", ") });
    if (cats.length) return t("descCategories", { categories: cats.join(", ") });
    if (cities.length) return t("descCities", { cities: cities.join(", ") });
    return t("descDefault");
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {creators.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onOpen(c.id)}
          className="group flex h-full flex-col items-center rounded-2xl border border-border bg-background p-6 text-center shadow-sm transition-[box-shadow,translate,border-color] duration-200 hover:-translate-y-0.5 hover:border-foreground/15 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-info"
        >
          <span className="flex size-20 items-center justify-center rounded-full border border-border bg-primary/10 font-display text-3xl font-bold text-primary">
            {c.name.charAt(0).toUpperCase()}
          </span>
          <h3 className="mt-4 line-clamp-1 text-base font-semibold text-foreground group-hover:text-primary">{c.name}</h3>
          <p className="mt-1 line-clamp-2 min-h-10 text-[13px] leading-5 text-muted-foreground">{describe(c)}</p>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-info-subtle px-3 py-1 text-xs font-semibold text-info">
            <CalendarDays className="size-3.5" aria-hidden />
            {t("events", { count: c.events })}
          </span>
        </button>
      ))}
    </div>
  );
}
