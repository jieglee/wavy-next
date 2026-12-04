"use client";

import { useTranslations } from "next-intl";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { useApiResource } from "@/hooks/use-api-resource";
import { useAuthToken } from "@/hooks/use-auth-session";
import { PersonalInfoForm } from "@/components/profile/personal-info-form";
import type { CustomerProfile } from "@/lib/profile";
import { apiGet } from "@/lib/api";
import type { FavoritesResponse } from "@/types/type";

export default function CustomerProfilePage() {
  const t = useTranslations("Profile");

  // token null (server / render hidrasi pertama) -> semua resource dianggap loading
  const authed = !!useAuthToken();
  // profil dari GET /me (sumber utama), bukan salinan di localStorage
  const me = useApiResource(authed ? "me-profile" : null, () => apiGet<CustomerProfile>("/me"));
  const favorites = useApiResource(authed ? "favorites" : null, () => apiGet<FavoritesResponse>("/favorites"));

  return (
    <div className="mx-auto max-w-5xl space-y-6 sm:space-y-8">
      {/* Informasi Personal (adaptasi halaman profil LOKET): form utama halaman ini */}
      {me.loading ? (
        <div className="rounded-xl border border-border bg-background p-4 sm:p-8">
          <LoadingState rows={4} />
        </div>
      ) : me.error !== undefined || !me.data ? (
        <ErrorState error={me.error} onRetry={me.reload} />
      ) : (
        <PersonalInfoForm profile={me.data} onSaved={(p) => me.mutate(() => p)} />
      )}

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
    <section className="space-y-3 rounded-xl border border-border bg-background p-4 sm:p-6">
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
