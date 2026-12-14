"use client";

import { createContext, useContext, useState, type ComponentType, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  Eye,
  FileText,
  Images,
  LayoutList,
  LayoutGrid,
  Map as MapIcon,
  ListChecks,
  MapPin,
  Mic2,
  QrCode,
  ReceiptText,
  ScanLine,
  ShieldCheck,
  Settings,
  Ticket,
  UsersRound,
  UserRoundCheck,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { bsGet, bsPost } from "@/lib/backstage-session";
import { formatWib, type StudioEventDetail } from "@/lib/backoffice";
import { useApiResource, type ApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import { ErrorState } from "@/components/states/async-states";
import { btn, EventBadges } from "@/components/admin/admin-ui";

type Ctx = { event: StudioEventDetail; resource: ApiResource<StudioEventDetail>; reload: () => void };
const WorkspaceContext = createContext<Ctx | null>(null);

/** Event yang sedang dibuka di ruang kerja /backstage/events/[id]/*. */
export function useWorkspaceEvent(): Ctx {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspaceEvent dipakai di luar EventWorkspace");
  return ctx;
}

export type WorkspaceItem = { slug: string; key: string; icon: ComponentType<{ className?: string }> };
export type WorkspaceGroup = { key: string; items: WorkspaceItem[] };

// Sub-sidebar ruang kerja (PLAN-v3 §5). Halaman lain (Deskripsi, Galeri, S&K, Line up, Penjualan, Pengunjung,
// Validasi, Staff) ditambahkan di sini oleh branch masing-masing.
export const WORKSPACE_NAV: WorkspaceGroup[] = [
  {
    key: "event",
    items: [
      { slug: "", key: "overview", icon: LayoutList },
      { slug: "description", key: "description", icon: FileText },
      { slug: "gallery", key: "gallery", icon: Images },
      { slug: "tickets", key: "tickets", icon: Ticket },
      { slug: "venue", key: "venue", icon: MapIcon },
      { slug: "seatmap", key: "seatmap", icon: LayoutGrid },
      { slug: "terms", key: "terms", icon: ListChecks },
      { slug: "lineup", key: "lineup", icon: Mic2 },
      { slug: "settings", key: "settings", icon: Settings },
    ],
  },
  {
    key: "sales",
    items: [
      { slug: "sales", key: "salesStats", icon: BarChart3 },
      { slug: "transactions", key: "transactions", icon: ReceiptText },
    ],
  },
  {
    key: "visitors",
    items: [
      { slug: "visitors", key: "visitorStats", icon: UsersRound },
      { slug: "owners", key: "owners", icon: UserRoundCheck },
    ],
  },
  {
    key: "validation",
    items: [
      { slug: "checkin", key: "checkin", icon: ScanLine },
      { slug: "scan", key: "scan", icon: QrCode },
    ],
  },
  {
    key: "staff",
    items: [{ slug: "staff", key: "staff", icon: ShieldCheck }],
  },
];

/**
 * Ruang kerja event: header (judul, status, aksi publish/tutup/buka lagi) + sub-sidebar.
 * Desktop: sub-sidebar kiri 3 kolom; < lg: baris tab yang bisa digulir horizontal.
 */
export function EventWorkspace({ id, children }: { id: string; children: ReactNode }) {
  const t = useTranslations("Backstage.workspace");
  const ready = useBackstageSession().ready;
  const resource = useApiResource(ready ? `bs-event-${id}` : null, () => bsGet<StudioEventDetail>(`/backstage/events/${id}`));
  useBackstageUnauthorized(resource.error);

  if (resource.loading)
    return (
      <div className="space-y-4" role="status" aria-busy>
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  if (resource.error !== undefined || !resource.data)
    return (
      <div className="space-y-4">
        <BackLink />
        <ErrorState error={resource.error} onRetry={resource.reload} />
      </div>
    );

  const ctx: Ctx = { event: resource.data, resource, reload: resource.reload };
  return (
    <WorkspaceContext.Provider value={ctx}>
      <WorkspaceHeader />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <SubNav id={id} label={t("subnavLabel")} />
        <div className="min-w-0 lg:col-span-9">{children}</div>
      </div>
    </WorkspaceContext.Provider>
  );
}

function BackLink() {
  const t = useTranslations("Backstage.workspace");
  return (
    <Link href="/backstage/events" className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-3.5 w-3.5" />
      {t("back")}
    </Link>
  );
}

function SubNav({ id, label }: { id: string; label: string }) {
  const t = useTranslations("Backstage.workspace");
  const pathname = usePathname();
  const base = `/backstage/events/${id}`;
  const href = (slug: string) => (slug ? `${base}/${slug}` : base);
  const active = (slug: string) => (slug ? pathname === href(slug) || pathname.startsWith(`${href(slug)}/`) : pathname === base);
  return (
    <nav aria-label={label} className="lg:col-span-3">
      {/* < lg: satu baris tab bergulir */}
      <ul className="scrollbar-hide -mx-4 flex gap-1 overflow-x-auto border-b border-border px-4 pb-2 lg:hidden">
        {WORKSPACE_NAV.flatMap((g) => g.items).map((item) => (
          <li key={item.key} className="shrink-0">
            <Link
              href={href(item.slug)}
              aria-current={active(item.slug) ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium",
                active(item.slug) ? "bg-foreground text-background" : "text-muted-foreground hover:bg-background"
              )}
            >
              <item.icon className="h-4 w-4" />
              {t(`nav.${item.key}`)}
            </Link>
          </li>
        ))}
      </ul>
      <div className="sticky top-6 hidden space-y-5 rounded-xl border border-border bg-background p-3 lg:block">
        {WORKSPACE_NAV.map((g) => (
          <div key={g.key}>
            <p className="mb-1 px-2 font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{t(`group.${g.key}`)}</p>
            <ul className="space-y-0.5">
              {g.items.map((item) => (
                <li key={item.key}>
                  <Link
                    href={href(item.slug)}
                    aria-current={active(item.slug) ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors",
                      active(item.slug) ? "bg-surface text-foreground" : "text-muted-foreground hover:bg-surface hover:text-foreground"
                    )}
                  >
                    <item.icon className={cn("h-4 w-4", active(item.slug) && "text-primary")} />
                    {t(`nav.${item.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}

/** Syarat publish (PLAN-v3 §1.3): deskripsi tidak kosong dan >= 1 kategori aktif. */
export function publishBlockers(ev: StudioEventDetail) {
  const text = ev.description.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim();
  return {
    description: !text,
    categories: !ev.ticket_categories.some((c) => c.is_active),
  };
}

function WorkspaceHeader() {
  const t = useTranslations("Backstage.workspace");
  const locale = useLocale();
  const backstageError = useAdminError();
  const { event: ev, reload } = useWorkspaceEvent();
  const [busy, setBusy] = useState(false);
  const blockers = publishBlockers(ev);
  const blocked = blockers.description || blockers.categories;

  async function run(path: string, success: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    try {
      await bsPost(`/backstage/events/${ev.id}/${path}`);
      toast.success(success);
      reload();
    } catch (err) {
      toast.error(backstageError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className="mb-6 space-y-3">
      <BackLink />
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-2">
          <EventBadges status={ev.status} salesStatus={ev.sales_status} />
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{ev.title}</h1>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-mono">
              <CalendarDays className="h-3.5 w-3.5" />
              {formatWib(ev.date, locale)}
            </span>
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{ev.venue || "—"}</span>
            </span>
            {ev.organizer_name && <span className="font-mono uppercase tracking-widest">{ev.organizer_name}</span>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/backstage/events/${ev.id}/preview`} className={btn.outline}>
            <Eye className="h-4 w-4" />
            {t("preview")}
          </Link>
          {ev.status === "draft" && (
            <button
              type="button"
              disabled={busy || blocked}
              title={blocked ? t("publishBlocked") : undefined}
              className={btn.primary}
              onClick={() => run("publish", t("published"))}
            >
              {t("publish")}
            </button>
          )}
          {ev.status === "published" && (
            <button type="button" disabled={busy} className={btn.dark} onClick={() => run("close-sales", t("closed"), t("confirmClose"))}>
              {t("close")}
            </button>
          )}
          {ev.status === "closed" && (
            <button type="button" disabled={busy} className={btn.primary} onClick={() => run("reopen-sales", t("reopened"))}>
              {t("reopen")}
            </button>
          )}
        </div>
      </div>
      {ev.status === "draft" && blocked && (
        <p className="rounded-lg bg-warning/10 px-3 py-2 text-xs text-warning">
          {t("publishNeeds")} {[blockers.description && t("needDescription"), blockers.categories && t("needCategory")].filter(Boolean).join(" · ")}
        </p>
      )}
    </header>
  );
}
