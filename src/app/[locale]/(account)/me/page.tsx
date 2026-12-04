"use client";

import { useTranslations } from "next-intl";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { RingChart } from "@/components/charts/ring-chart";
import { Ring } from "@/components/charts/ring";
import { useApiResource } from "@/hooks/use-api-resource";
import { useAuthToken } from "@/hooks/use-auth-session";
import { ProfileName } from "@/components/profile/profile-name";
import { LocaleToggle } from "@/components/i18n/locale-switcher";
import type { CustomerProfile } from "@/lib/profile";
import { cn } from "@/lib/utils";
import { apiGet } from "@/lib/api";
import type { CustomerLevel, FavoritesResponse, Order } from "@/types/type";

// Minimal konser (order paid, event berbeda) untuk level 1..5.
// Harus sama dengan customerService.level di wavy-backend.
const LEVEL_THRESHOLDS = [0, 1, 3, 5, 10];

const panelCls = "space-y-4 rounded-xl border border-border bg-background p-4 sm:p-6";

export default function CustomerProfilePage() {
  const t = useTranslations("Profile");
  const tAcc = useTranslations("Account.profile");

  // token null (server / render hidrasi pertama) -> semua resource dianggap loading
  const authed = !!useAuthToken();
  // profil dari GET /me (sumber utama), bukan salinan di localStorage
  const me = useApiResource(authed ? "me-profile" : null, () => apiGet<CustomerProfile>("/me"));
  const level = useApiResource(authed ? "me-level" : null, () => apiGet<CustomerLevel>("/me/level"));
  const orders = useApiResource(authed ? "orders-history" : null, () => apiGet<Order[]>("/orders/history"));
  const favorites = useApiResource(authed ? "favorites" : null, () => apiGet<FavoritesResponse>("/favorites"));

  return (
    <div className="mx-auto max-w-5xl space-y-6 sm:space-y-8">
      <header>
        <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{tAcc("eyebrow")}</p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{tAcc("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{tAcc("subtitle")}</p>
      </header>

      {/* Informasi dasar + pengaturan dalam satu kartu (dulu terpisah di referensi; isinya sama-sama milik akun) */}
      <section className={panelCls}>
        <h2 className="font-display text-lg font-bold text-foreground">{tAcc("basicInfo")}</h2>
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary font-display text-xl font-bold text-primary-foreground">
            {(me.data?.name || me.data?.email || "W").charAt(0).toUpperCase()}
          </div>
          {me.loading ? (
            <div className="space-y-2" role="status" aria-busy>
              <div className="h-6 w-40 animate-pulse rounded bg-muted" />
              <div className="h-3 w-28 animate-pulse rounded bg-muted" />
            </div>
          ) : me.error !== undefined || !me.data ? (
            <ErrorState error={me.error} onRetry={me.reload} className="border-0 p-0 py-2" />
          ) : (
            <ProfileName profile={me.data} onSaved={(p) => me.mutate(() => p)} />
          )}
        </div>
        <div className="border-t border-border pt-4">
          <h3 className="mb-3 font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{tAcc("settings")}</h3>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
            <span className="text-sm font-medium text-foreground">{t("language")}</span>
            <LocaleToggle />
          </div>
        </div>
      </section>

      {/* Profil (DESIGN §4 Radial): ring level di tengah, statistik mengelilingi */}
      <section className={panelCls}>
        <div>
          <h2 className="font-display text-lg font-bold text-foreground">{t("level.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("level.subtitle")}</p>
        </div>
        {level.loading ? (
          <LoadingState />
        ) : level.error || !level.data ? (
          <ErrorState error={level.error} onRetry={level.reload} />
        ) : (
          <LevelRadial data={level.data} orders={orders.data?.length} />
        )}
      </section>

      {favorites.loading ? (
        <LoadingState rows={2} />
      ) : favorites.error || !favorites.data ? (
        <ErrorState error={favorites.error} onRetry={favorites.reload} />
      ) : (
        <FavoriteList
          title={t("favorites.artists")}
          empty={t("favorites.artistsEmpty")}
          items={favorites.data.artists.map((a) => ({ id: a.id, name: a.name, meta: a.genre }))}
        />
      )}
    </div>
  );
}

function LevelRadial({ data, orders }: { data: CustomerLevel; orders?: number }) {
  const t = useTranslations("Profile.level");
  const next = LEVEL_THRESHOLDS[data.level]; // threshold level berikutnya (index = level saat ini)
  const max = next ?? Math.max(data.attended_concerts, 1);
  const ring = [{ label: t("ringLabel"), value: Math.min(data.attended_concerts, max), maxValue: max, color: "var(--chart-1)" }];
  const stats = [
    // nama level diterjemahkan di klien; level_label backend hanya cadangan untuk level di luar 1..5
    { key: "level", label: t("statLevel"), value: t.has(`labels.l${data.level}`) ? t(`labels.l${data.level}`) : data.level_label },
    { key: "attended", label: t("statAttended"), value: String(data.attended_concerts) },
    { key: "next", label: t("statNext"), value: next === undefined ? t("max") : t("remaining", { count: Math.max(0, next - data.attended_concerts) }) },
    { key: "orders", label: t("statOrders"), value: orders === undefined ? "-" : String(orders) },
  ];
  const tile = (s: (typeof stats)[number]) => (
    <div key={s.key} className="min-w-0 rounded-xl border border-border bg-surface p-4 text-center lg:text-left">
      <p className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{s.label}</p>
      <p className="mt-1 break-words font-display text-lg font-bold leading-tight tracking-tight text-foreground sm:text-xl">{s.value}</p>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-[1fr_auto_1fr] lg:gap-8">
        {/* Pusat ring dirender sendiri: render-prop RingCenter (Bklit) hanya dipakai saat hover,
            jadi tanpa hover ia menampilkan total nilai ("1 Total"), bukan level. */}
        <div className="flex flex-col items-center lg:order-2">
          <div className="relative">
            <RingChart data={ring} size={220} strokeWidth={16} baseInnerRadius={80}>
              <Ring index={0} />
            </RingChart>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{t("center")}</span>
              <span className="font-display text-5xl font-bold tracking-tight text-foreground">{data.level}</span>
              <span className="font-mono text-[11px] text-muted-foreground">
                {next === undefined ? t("attended", { count: data.attended_concerts }) : t("progress", { count: data.attended_concerts, target: next })}
              </span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:order-1 lg:grid-cols-1">{stats.slice(0, 2).map(tile)}</div>
        <div className="grid grid-cols-2 gap-3 lg:order-3 lg:grid-cols-1">{stats.slice(2).map(tile)}</div>
      </div>

      <ol className="grid grid-cols-5 gap-1.5 sm:gap-3" aria-label={t("tiersLabel")}>
        {LEVEL_THRESHOLDS.map((min, i) => {
          const lvl = i + 1;
          const reached = data.level >= lvl;
          return (
            <li
              key={lvl}
              className={cn("rounded-lg border px-1 py-2 text-center sm:p-3", reached ? "border-primary bg-primary/5" : "border-border opacity-60")}
            >
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-foreground">{t("tierShort", { level: lvl })}</p>
              <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{t("tierMin", { count: min })}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function FavoriteList({
  title,
  empty,
  items,
}: {
  title: string;
  empty: string;
  items: { id: number; name: string; meta?: string }[];
}) {
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-background p-4 sm:p-6">
      <h3 className="font-display text-base font-bold text-foreground">{title}</h3>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((it) => (
            <li key={it.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted p-3">
              <span className="truncate text-xs font-bold text-foreground">{it.name}</span>
              {it.meta && <span className="shrink-0 text-[10px] text-muted-foreground">{it.meta}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
