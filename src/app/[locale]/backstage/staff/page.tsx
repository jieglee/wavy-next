"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { KeyRound, Pencil, Plus, Power, Smartphone, Trash2, UserRoundCog } from "lucide-react";
import { cn } from "@/lib/utils";
import { bsDelete, bsGet, bsPatch, bsPost } from "@/lib/backstage-session";
import { formatWib } from "@/lib/backoffice";
import type { StaffAccount } from "@/lib/staff";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import { AsyncContent, EmptyState } from "@/components/states/async-states";
import { AdminPageHeader, btn, inputCls, labelCls } from "@/components/admin/admin-ui";
import { OrganizerFilter, organizerQuery, useOrganizerFilter, useOrganizerOptions } from "@/components/backstage/organizer-filter";
import { PasswordInput } from "@/components/auth/password-input";

type Draft = { name: string; email: string; password: string; organizer_id: string };
const empty: Draft = { name: "", email: "", password: "", organizer_id: "" };

/**
 * Staff (petugas gate, hanya login di app mobile). EO: staff miliknya; admin: staff EO mana pun.
 * Nonaktifkan bila staff sudah pernah scan (riwayat tetap ada, keputusan §11 E); hapus hanya bila belum pernah scan.
 */
export default function StaffPage() {
  const t = useTranslations("Backstage.staff");
  const locale = useLocale();
  const backstageError = useAdminError();
  const { ready, isAdmin } = useBackstageSession();
  const { organizerId } = useOrganizerFilter();
  const path = `/backstage/staff${organizerQuery(organizerId)}`;
  const staff = useApiResource(ready ? path : null, () => bsGet<StaffAccount[]>(path));
  const organizers = useOrganizerOptions(ready && isAdmin);
  useBackstageUnauthorized(staff.error);
  const [editing, setEditing] = useState<StaffAccount | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function open(s?: StaffAccount) {
    setError(null);
    setEditing(s ?? "new");
    setDraft(s ? { name: s.name, email: s.email, password: "", organizer_id: String(s.organizer_id) } : { ...empty, organizer_id: organizerId ? String(organizerId) : "" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (draft.name.trim().length < 2) return setError(t("errName"));
    if (editing === "new" && !/^\S+@\S+\.\S+$/.test(draft.email.trim())) return setError(t("errEmail"));
    if ((editing === "new" || draft.password) && draft.password.length < 8) return setError(t("errPassword"));
    setSaving(true);
    setError(null);
    try {
      if (editing === "new") {
        await bsPost("/backstage/staff", {
          name: draft.name.trim(),
          email: draft.email.trim().toLowerCase(),
          password: draft.password,
          ...(isAdmin && draft.organizer_id ? { organizer_id: Number(draft.organizer_id) } : {}),
        });
        toast.success(t("created"));
      } else if (editing) {
        await bsPatch(`/backstage/staff/${editing.id}`, { name: draft.name.trim(), ...(draft.password ? { password: draft.password } : {}) });
        toast.success(t("updated"));
      }
      setEditing(null);
      staff.reload();
    } catch (err) {
      setError(backstageError(err));
    } finally {
      setSaving(false);
    }
  }

  async function toggle(s: StaffAccount) {
    if (s.is_active && !window.confirm(t("confirmDeactivate", { name: s.name }))) return;
    try {
      await bsPatch(`/backstage/staff/${s.id}`, { is_active: !s.is_active });
      toast.success(s.is_active ? t("deactivated") : t("activated"));
      staff.reload();
    } catch (err) {
      toast.error(backstageError(err));
    }
  }

  async function remove(s: StaffAccount) {
    if (!window.confirm(t("confirmDelete", { name: s.name }))) return;
    try {
      await bsDelete(`/backstage/staff/${s.id}`);
      toast.success(t("deleted"));
      staff.reload();
    } catch (err) {
      toast.error(backstageError(err));
    }
  }

  const addBtn = (
    <button type="button" className={btn.primary} onClick={() => open()} disabled={editing !== null}>
      <Plus className="h-4 w-4" />
      {t("add")}
    </button>
  );

  return (
    <>
      <AdminPageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          <>
            <OrganizerFilter />
            {addBtn}
          </>
        }
      />
      <p className="mb-4 flex items-start gap-2 rounded-lg bg-info-subtle px-3 py-2 text-xs leading-relaxed text-info">
        <Smartphone className="mt-0.5 h-4 w-4 shrink-0" />
        {t("mobileInfo")}
      </p>

      {editing !== null && (
        <form onSubmit={save} noValidate className="mb-6 grid grid-cols-1 gap-4 rounded-xl border border-border bg-background p-4 sm:grid-cols-2 sm:p-6">
          <h2 className="font-display text-lg font-bold tracking-tight text-foreground sm:col-span-2">
            {editing === "new" ? t("formNew") : t("formEdit", { name: editing.name })}
          </h2>
          {isAdmin && editing === "new" && (
            <div className="sm:col-span-2">
              <label htmlFor="st-org" className={labelCls}>
                {t("organizer")}
              </label>
              <select id="st-org" className={inputCls} value={draft.organizer_id} onChange={(e) => setDraft({ ...draft, organizer_id: e.target.value })}>
                {organizers.data?.map((o) => (
                  <option key={o.id} value={o.is_official ? "" : o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="st-name" className={labelCls}>
              {t("name")}
            </label>
            <input id="st-name" className={inputCls} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={80} autoFocus />
          </div>
          <div>
            <label htmlFor="st-email" className={labelCls}>
              {t("email")}
            </label>
            <input
              id="st-email"
              type="email"
              className={cn(inputCls, editing !== "new" && "bg-surface text-muted-foreground")}
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              readOnly={editing !== "new"}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="st-password" className={labelCls}>
              {editing === "new" ? t("password") : t("newPassword")}
            </label>
            <PasswordInput
              id="st-password"
              autoComplete="new-password"
              className={inputCls}
              value={draft.password}
              onChange={(e) => setDraft({ ...draft, password: e.target.value })}
            />
            <p className="mt-1 text-xs text-muted-foreground">{editing === "new" ? t("passwordHint") : t("newPasswordHint")}</p>
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive sm:col-span-2">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
            <button type="button" className={btn.outline} onClick={() => setEditing(null)}>
              {t("cancel")}
            </button>
            <button type="submit" disabled={saving} className={btn.primary}>
              {saving ? t("saving") : t("save")}
            </button>
          </div>
        </form>
      )}

      <AsyncContent resource={staff} empty={<EmptyState icon={<UserRoundCog className="h-10 w-10" />} title={t("emptyTitle")} description={t("emptyText")} action={addBtn} />}>
        {(list) => (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((s) => (
              <li key={s.id} className={cn("flex flex-col gap-3 rounded-xl border border-border bg-background p-4", !s.is_active && "bg-surface")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{s.name}</p>
                    <p className="truncate font-mono text-xs text-muted-foreground">{s.email}</p>
                    {isAdmin && <p className="truncate text-[11px] text-muted-foreground">{s.organizer_name}</p>}
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-widest",
                      s.is_active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
                    )}
                  >
                    {s.is_active ? t("active") : t("inactive")}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground">
                  <p className="font-mono">{t("scans", { n: s.scan_count })}</p>
                  {!s.is_active && s.deactivated_at && <p className="font-mono">{t("deactivatedAt", { at: formatWib(s.deactivated_at, locale) })}</p>}
                  <p className="mt-1">{s.events.length ? t("eventsList", { list: s.events.map((e) => e.title).join(", ") }) : t("noEvents")}</p>
                </div>
                <div className="mt-auto flex flex-wrap gap-1">
                  <button type="button" className={btn.ghost} onClick={() => open(s)} disabled={editing !== null}>
                    <Pencil className="h-3.5 w-3.5" />
                    {t("edit")}
                  </button>
                  <button type="button" className={btn.ghost} onClick={() => open(s)} disabled={editing !== null} aria-label={t("resetPassword", { name: s.name })}>
                    <KeyRound className="h-3.5 w-3.5" />
                    {t("password")}
                  </button>
                  <button type="button" className={btn.ghost} onClick={() => toggle(s)}>
                    <Power className="h-3.5 w-3.5" />
                    {s.is_active ? t("deactivate") : t("activate")}
                  </button>
                  {s.scan_count === 0 && (
                    <button type="button" className={cn(btn.ghost, "hover:text-destructive")} onClick={() => remove(s)} aria-label={t("deleteLabel", { name: s.name })}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </AsyncContent>
    </>
  );
}
