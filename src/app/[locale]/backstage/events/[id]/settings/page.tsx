"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Trash2 } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { bsDelete } from "@/lib/backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import { btn } from "@/components/admin/admin-ui";
import { EventForm } from "@/components/backstage/event-form";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";

/** Pengaturan event: form 3 tab yang sama dengan Buat event + hapus event (hanya bila belum ada order). */
export default function EventSettingsPage() {
  const t = useTranslations("Backstage.workspace");
  const { event, reload } = useWorkspaceEvent();
  const router = useRouter();
  const backstageError = useAdminError();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (!window.confirm(t("confirmDelete", { title: event.title }))) return;
    setBusy(true);
    try {
      await bsDelete(`/backstage/events/${event.id}`);
      toast.success(t("deleted"));
      router.push("/backstage/events");
    } catch (err) {
      toast.error(backstageError(err));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <EventForm key={event.id} event={event} onSaved={reload} />
      <section className="rounded-xl border border-destructive/30 bg-background p-4 sm:p-6">
        <h2 className="font-display text-base font-bold text-foreground">{t("dangerTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("dangerText")}</p>
        <button type="button" disabled={busy} onClick={remove} className={`${btn.danger} mt-4`}>
          <Trash2 className="h-4 w-4" />
          {t("delete")}
        </button>
      </section>
    </div>
  );
}
