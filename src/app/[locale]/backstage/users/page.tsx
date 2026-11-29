"use client";

import { useDeferredValue, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { bsGet } from "@/lib/backstage-session";
import { formatWib } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { AsyncContent, EmptyState } from "@/components/states/async-states";
import { AdminPageHeader, inputCls } from "@/components/admin/admin-ui";
import { OrganizerStatusBadge, type Organizer } from "@/components/backstage/organizer-status-badge";

type UserType = "organizer" | "customer" | "staff";
type Customer = { id: number; name: string | null; email: string; phone: string; created_at: string; order_count: number; ticket_count: number };
type Staff = {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  deactivated_at: string | null;
  created_at: string;
  organizer_id: number;
  organizer_name: string;
  assigned_events: number;
};
type Row = Organizer | Customer | Staff;

/** Pengguna platform (admin): EO, pelanggan, staff — tabel di desktop, kartu di HP (DESIGN §6). */
export default function UsersPage() {
  const t = useTranslations("Backstage.users");
  const locale = useLocale();
  const ready = useBackstageSession().ready;
  const [type, setType] = useState<UserType>("organizer");
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query.trim());
  const path = `/admin/users?type=${type}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  const users = useApiResource(ready ? path : null, () => bsGet<Row[]>(path));
  useBackstageUnauthorized(users.error);

  const columns: Record<UserType, string[]> = {
    organizer: [t("col.name"), t("col.status"), t("col.events"), t("col.registered")],
    customer: [t("col.name"), t("col.orders"), t("col.tickets"), t("col.registered")],
    staff: [t("col.name"), t("col.organizer"), t("col.status"), t("col.assigned")],
  };
  const cells = (r: Row): React.ReactNode[] => {
    if (type === "organizer") {
      const o = r as Organizer;
      return [
        <Who key="n" name={o.name} email={o.email} />,
        <OrganizerStatusBadge key="s" status={o.status} />,
        <span key="e" className="font-mono">{o.event_count}</span>,
        <span key="d" className="font-mono text-xs">{formatWib(o.created_at, locale)}</span>,
      ];
    }
    if (type === "customer") {
      const c = r as Customer;
      return [
        <Who key="n" name={c.name || "—"} email={c.email} />,
        <span key="o" className="font-mono">{c.order_count}</span>,
        <span key="t" className="font-mono">{c.ticket_count}</span>,
        <span key="d" className="font-mono text-xs">{formatWib(c.created_at, locale)}</span>,
      ];
    }
    const s = r as Staff;
    return [
      <Who key="n" name={s.name} email={s.email} />,
      <span key="o">{s.organizer_name}</span>,
      <span
        key="s"
        className={cn(
          "inline-flex rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-widest",
          s.is_active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
        )}
      >
        {s.is_active ? t("active") : t("inactive")}
      </span>,
      <span key="a" className="font-mono">{s.assigned_events}</span>,
    ];
  };

  return (
    <>
      <AdminPageHeader title={t("title")} description={t("subtitle")} />
      <div className="mb-4 space-y-3">
        <div role="tablist" aria-label={t("tabsLabel")} className="flex gap-1 border-b border-border">
          {(["organizer", "customer", "staff"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={type === k}
              onClick={() => setType(k)}
              className={cn(
                "-mb-px border-b-2 px-3 py-2 text-sm font-semibold",
                type === k ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {t(`tab.${k}`)}
            </button>
          ))}
        </div>
        <label className="relative block">
          <span className="sr-only">{t("search")}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input type="search" className={cn(inputCls, "pl-9")} placeholder={t("searchPlaceholder")} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        {type === "organizer" && (
          <p className="text-xs text-muted-foreground">
            {t("organizerHint")}{" "}
            <Link href="/backstage/organizers" className="font-semibold text-primary hover:underline">
              {t("toVerification")}
            </Link>
          </p>
        )}
      </div>
      <AsyncContent resource={users} empty={<EmptyState title={q ? t("noMatch") : t("empty")} />}>
        {(rows) => (
          <>
            <div className="hidden overflow-hidden rounded-xl border border-border bg-background md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                  <tr>
                    {columns[type].map((c) => (
                      <th key={c} className="px-4 py-3 font-medium">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id}>
                      {cells(r).map((cell, i) => (
                        <td key={i} className="px-4 py-3 align-middle">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="space-y-2 md:hidden">
              {rows.map((r) => {
                const [who, ...rest] = cells(r);
                return (
                  <li key={r.id} className="space-y-2 rounded-xl border border-border bg-background p-3">
                    {who}
                    <dl className="grid grid-cols-3 gap-2 text-xs">
                      {rest.map((cell, i) => (
                        <div key={i} className="min-w-0">
                          <dt className="truncate font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{columns[type][i + 1]}</dt>
                          <dd className="truncate text-foreground">{cell}</dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </AsyncContent>
    </>
  );
}

function Who({ name, email }: { name: string; email: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-semibold text-foreground">{name}</p>
      <p className="truncate font-mono text-xs text-muted-foreground">{email}</p>
    </div>
  );
}
