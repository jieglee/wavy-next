"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, CornerDownLeft, Search } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { apiGet } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { cn } from "@/lib/utils";
import { EventPoster } from "@/components/concerts/event-poster";
import type { Concert } from "@/types/type";
import { glassCard } from "./account-ui";
import { ACCOUNT_NAV_ITEMS } from "./nav-config";

type Result =
  | { kind: "page"; id: string; href: string; label: string; icon: (typeof ACCOUNT_NAV_ITEMS)[number]["icon"] }
  | { kind: "concert"; id: string; href: string; concert: Concert };

type ConcertSearch = { q: string; list?: Concert[]; error?: unknown };

/** Command palette dasbor akun (⌘K / Ctrl+K): pindah halaman dan cari konser (GET /concerts?q=). */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("Account.palette");
  const tn = useTranslations("Account.shell.nav");
  const format = useFormatter();
  const errorMessage = useErrorMessage();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [search, setSearch] = useState<ConcertSearch>({ q: "" });
  const q = query.trim();

  // cari konser setelah 200 ms tanpa ketikan; hasil lama dibuang kalau query sudah berubah
  useEffect(() => {
    if (!open || q.length < 2) return;
    let cancelled = false;
    const id = setTimeout(() => {
      apiGet<Concert[]>(`/concerts?q=${encodeURIComponent(q)}`).then(
        (list) => !cancelled && setSearch({ q, list: Array.isArray(list) ? list.slice(0, 6) : [] }),
        (error: unknown) => !cancelled && setSearch({ q, error })
      );
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [q, open]);

  const searching = q.length >= 2 && search.q !== q;
  const concerts = useMemo(() => (q.length >= 2 && search.q === q ? (search.list ?? []) : []), [q, search]);

  const results = useMemo<Result[]>(() => {
    const lower = q.toLowerCase();
    const pages = ACCOUNT_NAV_ITEMS.filter((i) => !lower || tn(i.key).toLowerCase().includes(lower)).map<Result>((i) => ({
      kind: "page",
      id: `page-${i.key}`,
      href: i.href,
      label: tn(i.key),
      icon: i.icon,
    }));
    return [...concerts.map<Result>((c) => ({ kind: "concert", id: `concert-${c.id}`, href: `/concerts/${c.id}`, concert: c })), ...pages];
  }, [q, concerts, tn]);

  const active = Math.min(cursor, Math.max(results.length - 1, 0));

  function go(r: Result | undefined) {
    if (!r) return;
    onClose();
    router.push(r.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === "Escape") {
      onClose();
    }
  }

  const section = (title: string) => (
    <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{title}</p>
  );

  return (
    <AnimatePresence onExitComplete={() => setQuery("")}>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <button type="button" aria-label={t("close")} onClick={onClose} className="absolute inset-0 bg-foreground/25 backdrop-blur-[2px]" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t("title")}
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 520, damping: 40 }}
            onAnimationComplete={() => inputRef.current?.focus()}
            className={cn(glassCard, "relative w-full max-w-xl overflow-hidden bg-popover/90 shadow-2xl shadow-foreground/15")}
          >
            <div className="flex items-center gap-3 border-b border-border px-4">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCursor(0);
                }}
                onKeyDown={onKeyDown}
                placeholder={t("placeholder")}
                aria-label={t("placeholder")}
                aria-activedescendant={results[active]?.id}
                aria-controls="palette-results"
                className="h-12 min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground"
              />
              <kbd className="rounded-md border border-border px-1.5 py-0.5 font-sans text-[11px] text-muted-foreground">{t("escKey")}</kbd>
            </div>

            <ul id="palette-results" role="listbox" aria-label={t("title")} className="max-h-[min(60vh,420px)] overflow-y-auto p-1.5">
              {q.length >= 2 && (
                <>
                  {section(t("concerts"))}
                  {searching ? (
                    <li className="px-3 py-2 text-sm text-muted-foreground">{t("searching")}</li>
                  ) : search.error !== undefined ? (
                    <li role="alert" className="px-3 py-2 text-sm text-destructive">{errorMessage(search.error)}</li>
                  ) : concerts.length === 0 ? (
                    <li className="px-3 py-2 text-sm text-muted-foreground">{t("noConcerts", { query: q })}</li>
                  ) : null}
                </>
              )}
              {results.map((r, i) => (
                <li key={r.id}>
                  {i === concerts.length && section(t("pages"))}
                  <button
                    id={r.id}
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    onMouseMove={() => setCursor(i)}
                    onClick={() => go(r)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-left text-sm",
                      i === active ? "bg-foreground/[0.07] text-foreground" : "text-foreground/85"
                    )}
                  >
                    {r.kind === "page" ? (
                      <>
                        <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-foreground">
                          <r.icon className="h-4 w-4" />
                        </span>
                        <span className="flex-1 truncate">{r.label}</span>
                      </>
                    ) : (
                      <>
                        <span className="relative size-9 shrink-0 overflow-hidden rounded-lg">
                          <EventPoster src={r.concert.poster_url} title={r.concert.title} size="sm" className="h-full w-full object-cover" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{r.concert.title}</span>
                          <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                            <CalendarDays className="h-3 w-3 shrink-0" />
                            {format.dateTime(new Date(r.concert.date), { dateStyle: "medium", timeZone: "Asia/Jakarta" })} · {r.concert.venue}
                          </span>
                        </span>
                      </>
                    )}
                    {i === active && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
