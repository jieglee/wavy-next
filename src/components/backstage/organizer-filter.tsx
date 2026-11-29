"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { bsGet } from "@/lib/backstage-session";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession } from "@/hooks/use-backstage-session";
import { inputCls } from "@/components/admin/admin-ui";

export type OrganizerOption = { id: number; name: string; status: string; is_official: boolean };

const KEY = "wavy_backstage_eo_filter";
const EVENT = "wavy-eo-filter";

/**
 * Filter EO untuk admin (PLAN-v3: "semua menu EO untuk SEMUA EO, filter per EO").
 * Pilihan disimpan per tab (sessionStorage) supaya ikut saat pindah menu. EO tidak melihat filter ini;
 * datanya selalu dibatasi backend ke miliknya. Hasil: organizer_id terpilih (undefined = semua).
 */
export function useOrganizerFilter() {
  const { isAdmin } = useBackstageSession();
  const [value, setValue] = useState<number | undefined>(undefined);
  useEffect(() => {
    const read = () => {
      const raw = sessionStorage.getItem(KEY);
      setValue(raw ? Number(raw) : undefined);
    };
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);
  const set = (id: number | undefined) => {
    if (id === undefined) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, String(id));
    window.dispatchEvent(new Event(EVENT));
  };
  return { organizerId: isAdmin ? value : undefined, setOrganizerId: set, isAdmin };
}

/** Query string ?organizer_id= untuk endpoint backstage (kosong bila semua / bukan admin). */
export const organizerQuery = (id: number | undefined, prefix: "?" | "&" = "?") => (id ? `${prefix}organizer_id=${id}` : "");

/** Daftar EO aktif (termasuk Wavy Official) — hanya admin. */
export function useOrganizerOptions(enabled: boolean) {
  return useApiResource(enabled ? "bs-organizer-options" : null, async () =>
    (await bsGet<OrganizerOption[]>("/admin/organizers?status=active")).sort((a, b) =>
      a.is_official === b.is_official ? a.name.localeCompare(b.name) : a.is_official ? -1 : 1
    )
  );
}

/** Select "EO: semua / ..." di header halaman. Tidak dirender untuk EO. */
export function OrganizerFilter({ className }: { className?: string }) {
  const t = useTranslations("Backstage.filter");
  const { organizerId, setOrganizerId, isAdmin } = useOrganizerFilter();
  const options = useOrganizerOptions(isAdmin);
  if (!isAdmin) return null;
  return (
    <label className={className}>
      <span className="sr-only">{t("organizer")}</span>
      <select
        className={`${inputCls} py-1.5 sm:w-56`}
        value={organizerId ?? ""}
        onChange={(e) => setOrganizerId(e.target.value ? Number(e.target.value) : undefined)}
        disabled={options.loading}
        aria-invalid={options.error !== undefined || undefined}
      >
        <option value="">{options.error !== undefined ? t("loadFailed") : t("all")}</option>
        {options.data?.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}
