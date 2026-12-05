"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Check, Download, FileText, Loader2, RotateCcw } from "lucide-react";
import { bsDownload, bsGet, bsPost } from "@/lib/backstage-session";
import { formatBytes, maskTail, type LegalInfo } from "@/lib/backstage-finance";
import { useApiResource } from "@/hooks/use-api-resource";
import { useAdminError } from "@/hooks/use-admin-error";
import { btn, inputCls, labelCls } from "@/components/admin/admin-ui";
import { LegalStatusBadge } from "@/components/backstage/finance-ui";

/** Panel admin di Verifikasi EO: lihat Informasi Legal EO, unduh dokumen, Verifikasi / Minta perbaikan (hanya saat pending). */
export function LegalReview({ organizerId }: { organizerId: number }) {
  const t = useTranslations("Backstage.legal");
  const backstageError = useAdminError();
  const legal = useApiResource(`admin-legal-${organizerId}`, () => bsGet<LegalInfo>(`/admin/organizers/${organizerId}/legal`));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function review(decision: "verified" | "needs_revision") {
    if (decision === "needs_revision" && note.trim().length < 5) return setError(t("review.noteRequired"));
    setBusy(decision);
    setError(null);
    try {
      const next = await bsPost<LegalInfo>(`/admin/organizers/${organizerId}/legal/review`, { decision, note: note.trim() });
      legal.mutate(() => next);
      setNote("");
      toast.success(t("review.done"));
    } catch (err) {
      setError(backstageError(err));
    } finally {
      setBusy(null);
    }
  }

  async function download(kind: string, name: string) {
    setBusy(kind);
    try {
      await bsDownload(`/admin/organizers/${organizerId}/legal/documents/${kind}`, name);
    } catch (err) {
      toast.error(backstageError(err));
    } finally {
      setBusy(null);
    }
  }

  const info = legal.data;
  return (
    <section className="mt-5 border-t border-border pt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-bold text-foreground">{t("review.title")}</h3>
        {info && <LegalStatusBadge status={info.status} />}
      </div>
      {legal.loading ? (
        <div className="h-16 animate-pulse rounded-lg bg-muted" aria-hidden />
      ) : legal.error !== undefined || !info ? (
        <p className="text-sm text-destructive">{backstageError(legal.error)}</p>
      ) : info.status === "unverified" ? (
        <p className="text-sm text-muted-foreground">{t("review.none")}</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div className="col-span-2">
              <dt className={labelCls}>{t("review.entity")}</dt>
              <dd className="text-foreground">{info.entity_type === "company" ? t("company.title") : t("individual.title")}</dd>
            </div>
            {info.entity_type === "individual" ? (
              <>
                <div>
                  <dt className={labelCls}>{t("ktp.number")}</dt>
                  <dd className="font-mono text-xs text-foreground">{maskTail(info.fields?.ktp_number)}</dd>
                </div>
                <div>
                  <dt className={labelCls}>{t("ktp.name")}</dt>
                  <dd className="break-words text-foreground">{info.fields?.ktp_name}</dd>
                </div>
              </>
            ) : (
              <>
                <div>
                  <dt className={labelCls}>{t("npwp.number")}</dt>
                  <dd className="font-mono text-xs text-foreground">{maskTail(info.fields?.npwp_number)}</dd>
                </div>
                <div>
                  <dt className={labelCls}>{t("nib.number")}</dt>
                  <dd className="font-mono text-xs text-foreground">{maskTail(info.fields?.nib_number)}</dd>
                </div>
              </>
            )}
          </dl>
          <ul className="mt-3 space-y-2">
            {info.documents.map((d) => (
              <li key={d.kind} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2">
                <FileText className="size-4 shrink-0 text-info" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-sm">
                  <span className="font-semibold">{t(`docLabel.${d.kind}`)}</span> · {d.file_name}
                </span>
                <span className="font-mono text-xs text-muted-foreground">{formatBytes(d.size_bytes)}</span>
                <button type="button" onClick={() => download(d.kind, d.file_name)} disabled={!!busy} aria-label={t("download", { name: d.file_name })} className={btn.ghost}>
                  {busy === d.kind ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
          {info.status === "needs_revision" && info.review_note && (
            <p className="mt-3 rounded-lg bg-warning/10 px-3 py-2 text-sm text-foreground">{info.review_note}</p>
          )}
          {info.status === "pending" && (
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor={`legal-note-${organizerId}`} className={labelCls}>
                  {t("review.revise")}
                </label>
                <textarea
                  id={`legal-note-${organizerId}`}
                  rows={2}
                  maxLength={500}
                  className={inputCls}
                  placeholder={t("review.notePlaceholder")}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
              {error && (
                <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button type="button" disabled={!!busy} className={btn.outline} onClick={() => review("needs_revision")}>
                  <RotateCcw className="h-4 w-4" aria-hidden />
                  {t("review.revise")}
                </button>
                <button type="button" disabled={!!busy} className={btn.primary} onClick={() => review("verified")}>
                  <Check className="h-4 w-4" aria-hidden />
                  {t("review.approve")}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
