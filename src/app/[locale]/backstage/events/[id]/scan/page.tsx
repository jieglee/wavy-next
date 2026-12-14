"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";
import { ScanStation, type ScanInput, type ScanTicket } from "@/components/scan/scan-station";
import { bsPost } from "@/lib/backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";

/**
 * Validasi > Scan QR web (DESIGN §4 Axial). Hanya tiket event ruang kerja ini yang diterima (tiket event lain -> WRONG_EVENT).
 */
export default function EventScanPage() {
  const t = useTranslations("Studio.scan");
  const adminError = useAdminError();
  const { event } = useWorkspaceEvent();
  const check = useCallback(
    async (input: ScanInput) =>
      (await bsPost<{ message: string; ticket: ScanTicket }>("/backstage/scan/validate", { ...input, event_id: event.id })).ticket,
    [event.id]
  );

  return (
    <>
      <div className="mb-4">
        <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("title")}</h2>
        <p className="text-sm text-muted-foreground">{t("subtitleEvent")}</p>
      </div>
      <ScanStation check={check} errorText={adminError} />
    </>
  );
}
