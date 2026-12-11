"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, ChevronLeft, ChevronRight, ImageIcon, MapPin, UserRound } from "lucide-react";
import Navbar from "@/components/landing/navbar";
import Footer from "@/components/landing/footer";
import { apiGet } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";
import { AsyncContent } from "@/components/states/async-states";
import { OrganizerEventCard } from "@/components/organizer/organizer-event-card";
import {
  EVENTS_PER_PAGE,
  EVENT_SORTS,
  type EventSort,
  type EventTab,
  type OrganizerEventsPage,
  type PublicOrganizer,
} from "@/lib/organizer-profile";
import { cn } from "@/lib/utils";

/**
 * Profil publik Event Creator (gaya Loket): banner, foto + info EO di kiri, event di kanan (tab Event Aktif / Event Lalu,
 * Urutkan, pagination). Data: GET /organizers/:slug dan /organizers/:slug/events — sama dengan Pengaturan Akun EO.
 *
 * <main> wajib `w-full`: <body> adalah flex kolom, tanpa itu lebar halaman menyusut mengikuti isi
 * (tab Event Lalu yang kosong membuat seluruh halaman mengecil). Area daftar event punya tinggi minimum
 * setinggi satu baris kartu supaya pindah tab / kosong / loading tidak menggeser tata letak.
 */
export default function OrganizerProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const key = encodeURIComponent(slug);
  const profile = useApiResource(`organizer:${key}`, () => apiGet<PublicOrganizer>(`/organizers/${key}`));

  return (
    <>
      <Navbar />
      <main className="mx-auto min-h-[60vh] w-full max-w-7xl px-4 pb-14 pt-6 sm:px-6 lg:px-8">
        <AsyncContent resource={profile} isEmpty={() => false}>
          {(o) => <Profile organizer={o} slug={key} />}
        </AsyncContent>
      </main>
      <Footer />
    </>
  );
}

function Profile({ organizer: o, slug }: { organizer: PublicOrganizer; slug: string }) {
  const t = useTranslations("OrganizerProfile");
  const locale = useLocale();
  const since = new Date(o.created_at).toLocaleDateString(locale === "en" ? "en-GB" : "id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  const socials = [
    o.twitter && { href: `https://x.com/${o.twitter}`, label: `Twitter @${o.twitter}`, icon: XIcon },
    o.instagram && { href: `https://instagram.com/${o.instagram}`, label: `Instagram @${o.instagram}`, icon: InstagramIcon },
    o.facebook_url && { href: o.facebook_url, label: "Facebook", icon: FacebookIcon },
  ].filter(Boolean) as { href: string; label: string; icon: (p: { className?: string }) => React.ReactElement }[];

  return (
    <>
      <div className="relative z-0 aspect-[3/1] w-full overflow-hidden rounded-lg bg-gradient-to-r from-info/25 via-info-subtle to-primary/25 sm:aspect-[4/1]">
        {o.banner_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL Cloudinary, rasio bebas
          <img src={o.banner_url} alt={t("bannerAlt", { name: o.name })} className="size-full object-cover object-center" />
        ) : (
          <div className="flex size-full items-center justify-center text-info/50" aria-hidden>
            <ImageIcon className="size-10" strokeWidth={1.5} />
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-10">
        <aside className="min-w-0 px-2 lg:px-0">
          <span className="relative z-10 -mt-12 flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-background bg-muted text-muted-foreground shadow-md ring-1 ring-border sm:-mt-14 sm:size-28">
            {o.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL Cloudinary
              <img src={o.avatar_url} alt={t("avatarAlt", { name: o.name })} className="size-full object-cover object-center" />
            ) : (
              <UserRound className="size-12" aria-hidden />
            )}
          </span>
          <h1 className="mt-3 break-words font-display text-xl font-bold text-foreground">{o.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("memberSince", { date: since })}</p>
          {o.address && (
            <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
              <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span className="break-words">{o.address}</span>
            </p>
          )}
          {socials.length > 0 && (
            <div className="mt-4 flex gap-2">
              {socials.map(({ href, label, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex size-9 items-center justify-center rounded-full border border-border text-foreground/70 transition hover:border-info hover:text-info"
                >
                  <Icon className="size-4" />
                </a>
              ))}
            </div>
          )}
          {o.about && (
            <section className="mt-6 border-t border-border pt-4">
              <h2 className="text-sm font-bold text-foreground">{t("about")}</h2>
              <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-muted-foreground">{o.about}</p>
            </section>
          )}
          {o.featured_event && (
            <section className="mt-6 border-t border-border pt-4">
              <h2 className="mb-3 text-sm font-bold text-foreground">{t("featured")}</h2>
              <OrganizerEventCard event={o.featured_event} organizer={o} />
            </section>
          )}
        </aside>

        <Events organizer={o} slug={slug} />
      </div>
    </>
  );
}

function Events({ organizer, slug }: { organizer: PublicOrganizer; slug: string }) {
  const t = useTranslations("OrganizerProfile");
  const [tab, setTab] = useState<EventTab>("active");
  const [sort, setSort] = useState<EventSort>("start_asc");
  const [page, setPage] = useState(1);
  const query = `tab=${tab}&sort=${sort}&page=${page}&limit=${EVENTS_PER_PAGE}`;
  const events = useApiResource(`organizer-events:${slug}?${query}`, () => apiGet<OrganizerEventsPage>(`/organizers/${slug}/events?${query}`));

  const tabs: { key: EventTab; label: string }[] = [
    { key: "active", label: t("tabActive") },
    { key: "past", label: t("tabPast") },
  ];

  return (
    <section className="w-full min-w-0 pt-2 lg:pt-6">
      <div role="tablist" aria-label={t("tabsLabel")} className="scrollbar-hide flex gap-6 overflow-x-auto border-b border-border">
        {tabs.map((x) => (
          <button
            key={x.key}
            type="button"
            role="tab"
            aria-selected={tab === x.key}
            onClick={() => {
              setTab(x.key);
              setPage(1);
            }}
            className={cn(
              "-mb-px shrink-0 whitespace-nowrap border-b-2 pb-3 text-sm font-semibold transition-colors",
              tab === x.key ? "border-info text-info" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {x.label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="min-h-5 text-sm text-muted-foreground" aria-live="polite">
          {events.data
            ? t("showing", {
                from: events.data.total === 0 ? 0 : (events.data.page - 1) * events.data.limit + 1,
                to: (events.data.page - 1) * events.data.limit + events.data.items.length,
                total: events.data.total,
              })
            : " "}
        </p>
        <label className="flex items-center gap-2 text-sm">
          <span className="font-semibold text-foreground/80">{t("sortLabel")}</span>
          <span className="relative">
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as EventSort);
                setPage(1);
              }}
              className="cursor-pointer appearance-none rounded-md border border-input bg-background py-1.5 pl-3 pr-8 text-sm text-foreground outline-none focus:border-info focus:ring-2 focus:ring-info/20"
            >
              {EVENT_SORTS.map((s) => (
                <option key={s} value={s}>
                  {t(`sort.${s}`)}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          </span>
        </label>
      </div>

      <div className="mt-5 flex min-h-[18rem] flex-col">
        <AsyncContent resource={events} isEmpty={() => false} loadingRows={2}>
          {(res) =>
            res.items.length === 0 ? (
              <p className="flex min-h-[18rem] flex-1 items-center justify-center rounded-lg border border-dashed border-border px-4 text-center text-sm text-muted-foreground">{t("empty")}</p>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {res.items.map((e) => (
                    <OrganizerEventCard key={e.id} event={e} organizer={organizer} />
                  ))}
                </div>
                <Pagination page={res.page} pages={Math.ceil(res.total / res.limit)} onPage={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
              </>
            )
          }
        </AsyncContent>
      </div>
    </section>
  );
}

/** Nomor halaman dengan elipsis; tidak tampil bila hanya satu halaman. */
function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  const t = useTranslations("OrganizerProfile");
  if (pages <= 1) return null;
  const nums = [...new Set([1, page - 1, page, page + 1, pages].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);
  const btnCls = "flex size-9 items-center justify-center rounded-md border text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <nav aria-label={t("pagination")} className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
      <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label={t("prev")} className={cn(btnCls, "border-border hover:bg-muted")}>
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-1.5">
          {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-muted-foreground">…</span>}
          <button
            type="button"
            onClick={() => onPage(n)}
            aria-current={n === page ? "page" : undefined}
            className={cn(btnCls, n === page ? "border-info bg-info text-info-foreground" : "border-border text-foreground hover:bg-muted")}
          >
            {n}
          </button>
        </span>
      ))}
      <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label={t("next")} className={cn(btnCls, "border-border hover:bg-muted")}>
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </nav>
  );
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2Z" />
    </svg>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5H16.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3Z" />
    </svg>
  );
}
