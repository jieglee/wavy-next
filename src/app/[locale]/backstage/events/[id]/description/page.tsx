"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { bsPut } from "@/lib/backstage-session";
import { eventPayload } from "@/lib/backoffice";
import { useAdminError } from "@/hooks/use-admin-error";
import { btn, labelCls } from "@/components/admin/admin-ui";
import ConcertDescription from "@/components/concerts/concert-description";
import { RichTextEditor } from "@/components/backstage/rich-text-editor";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";

/** Deskripsi event: editor (paragraf, tebal, list, link) + pratinjau dengan komponen halaman pelanggan. */
export default function EventDescriptionPage() {
  const t = useTranslations("Backstage.content");
  const backstageError = useAdminError();
  const { event, reload } = useWorkspaceEvent();
  const [html, setHtml] = useState(event.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = html !== (event.description ?? "");

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await bsPut(`/backstage/events/${event.id}`, eventPayload(event, { description: html }));
      toast.success(t("descriptionSaved"));
      reload();
    } catch (err) {
      setError(backstageError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 id="desc-label" className="font-display text-lg font-bold tracking-tight text-foreground">
          {t("descriptionTitle")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("descriptionHint")}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <RichTextEditor value={html} onChange={setHtml} labelledBy="desc-label" />
          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex items-center justify-end gap-3">
            {dirty && <span className="font-mono text-[11px] uppercase tracking-widest text-warning">{t("unsaved")}</span>}
            <button type="button" disabled={saving || !dirty} onClick={save} className={btn.primary}>
              {saving ? t("saving") : t("save")}
            </button>
          </div>
        </div>
        <div className="min-w-0">
          <p className={labelCls}>{t("previewCustomer")}</p>
          <div className="rounded-xl border border-border bg-background p-4">
            {html ? <ConcertDescription description={html} /> : <p className="text-sm text-muted-foreground">{t("descriptionEmpty")}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
