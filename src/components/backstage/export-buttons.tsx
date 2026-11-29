"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { FileDown } from "lucide-react";
import { bsDownload } from "@/lib/backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import { btn } from "@/components/admin/admin-ui";
import { organizerQuery } from "@/components/backstage/organizer-filter";

/** Unduh rekap order CSV / XLSX (GET /backstage/orders/export) — per event atau semua sesuai scope. */
export function ExportButtons({ eventId, organizerId, status }: { eventId?: number; organizerId?: number; status?: string }) {
  const t = useTranslations("Backstage.reports");
  const backstageError = useAdminError();
  const [busy, setBusy] = useState<"csv" | "xlsx" | null>(null);

  async function download(format: "csv" | "xlsx") {
    setBusy(format);
    try {
      const params = new URLSearchParams({ format });
      if (eventId !== undefined) params.set("event_id", String(eventId));
      if (status) params.set("status", status);
      await bsDownload(`/backstage/orders/export?${params}${organizerQuery(organizerId, "&")}`);
      toast.success(t("downloaded"));
    } catch (err) {
      toast.error(backstageError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {(["xlsx", "csv"] as const).map((f) => (
        <button key={f} type="button" disabled={busy !== null} onClick={() => download(f)} className={f === "xlsx" ? btn.dark : btn.outline}>
          <FileDown className="h-4 w-4" />
          {busy === f ? t("preparing") : t(f === "xlsx" ? "exportXlsx" : "exportCsv")}
        </button>
      ))}
    </div>
  );
}
