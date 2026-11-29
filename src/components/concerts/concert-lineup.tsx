"use client";

import { useTranslations } from "next-intl";
import { Mic2 } from "lucide-react";

export type LineupItem = { id: number; name: string; genre?: string; photo_url?: string };

/** Line up selain headliner (detail konser pelanggan & pratinjau Backstage). */
export default function ConcertLineup({ artists }: { artists: LineupItem[] }) {
  const t = useTranslations("ConcertDetail");
  if (!artists.length) return null;
  return (
    <section>
      <div className="flex items-center gap-2">
        <Mic2 className="h-5 w-5 text-foreground" />
        <h2 className="text-[20px] font-bold text-foreground">{t("lineup")}</h2>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {artists.map((a) => (
          <li key={a.id} className="flex items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-stage text-xs font-bold text-primary-foreground">
              {a.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.photo_url} alt="" className="h-full w-full object-cover" loading="lazy" />
              ) : (
                a.name.slice(0, 1).toUpperCase()
              )}
            </span>
            <span className="text-sm font-medium text-foreground">{a.name}</span>
            {a.genre && <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{a.genre}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
