"use client";

import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { AlertTriangle } from "lucide-react";
import { formatIDR } from "@/lib/price";
import { bsPost } from "@/lib/backstage-session";
import { formatWib, type RefundRequired } from "@/lib/backoffice";
import { useAdminError } from "@/hooks/use-admin-error";
import { btn, inputCls, labelCls } from "@/components/admin/admin-ui";

/**
 * Dashboard Backstage: pembayaran Midtrans yang tidak menerbitkan tiket (masuk setelah order tidak berlaku, atau
 * pembayaran kedua untuk order yang sudah lunas). Satu baris = satu pembayaran. Admin/EO mengembalikan dana di luar
 * Wavy lalu menandai selesai: catatan internal (wajib, tidak pernah ke pembeli) + pesan untuk pembeli (opsional).
 * Panel hanya tampil bila ada isinya.
 */
export function RefundsPanel({ items, onChanged, className }: { items: RefundRequired[]; onChanged: () => void; className?: string }) {
  const t = useTranslations("Backstage.dashboard.refunds");
  if (!items.length) return null;
  return (
    <section
      aria-labelledby="refunds-title"
      className={`min-w-0 rounded-xl border border-warning/40 bg-warning/5 p-4 sm:p-6 ${className ?? ""}`}
    >
      <div className="mb-3 flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
        <div className="min-w-0">
          <h2 id="refunds-title" className="font-display text-base font-bold tracking-tight text-foreground">
            {t("title")} ({items.length})
          </h2>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">{t("caption")}</p>
        </div>
      </div>
      <p className="mb-4 text-sm text-muted-foreground">{t("intro")}</p>
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {items.map((r) => (
          <RefundItem key={r.id} item={r} onChanged={onChanged} />
        ))}
      </ul>
    </section>
  );
}

function RefundItem({ item, onChanged }: { item: RefundRequired; onChanged: () => void }) {
  const t = useTranslations("Backstage.dashboard.refunds");
  const locale = useLocale();
  const adminError = useAdminError();
  const noteId = useId();
  const messageId = useId();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!note.trim()) {
      setError(t("noteRequired"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await bsPost(`/backstage/refunds/${item.id}/handled`, { internal_note: note.trim(), customer_message: message.trim() });
      toast.success(t("handled", { id: item.order_id }));
      onChanged();
    } catch (err) {
      setError(adminError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
      <div className="min-w-0 space-y-1">
        <p className="truncate font-semibold text-foreground">{item.event_title}</p>
        <p className="font-mono text-xs text-muted-foreground">
          {t("order", { id: item.order_id, count: item.quantity, category: item.category_name ?? "—" })}
        </p>
        <p className="text-sm text-foreground">
          {item.full_name} · <span className="break-all">{item.email}</span> · {item.phone}
        </p>
        <p className="text-sm font-medium text-warning">{t(`reason.${item.reason}`)}</p>
        <p className="break-all font-mono text-[11px] text-muted-foreground">
          {t("paidAt", { time: formatWib(item.created_at, locale) })} · {t("ref", { ref: item.payment_ref })}
          {item.transaction_id && <> · {t("txn", { id: item.transaction_id })}</>}
        </p>
      </div>
      <div className="flex flex-col items-start gap-2 md:items-end">
        <p className="font-mono text-base font-bold text-foreground">{formatIDR(Number(item.amount))}</p>
        {!open && (
          <button type="button" className={btn.outline} onClick={() => setOpen(true)}>
            {t("markHandled")}
          </button>
        )}
      </div>
      {open && (
        <div className="space-y-2 md:col-span-2">
          <label htmlFor={noteId} className={labelCls}>
            {t("noteLabel")}
          </label>
          <textarea
            id={noteId}
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("notePlaceholder")}
            aria-invalid={!!error}
            aria-describedby={error ? `${noteId}-hint ${noteId}-err` : `${noteId}-hint`}
            className={inputCls}
          />
          <p id={`${noteId}-hint`} className="text-xs text-muted-foreground">
            {t("noteHint")}
          </p>
          {error && (
            <p id={`${noteId}-err`} role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
          <label htmlFor={messageId} className={labelCls}>
            {t("messageLabel")}
          </label>
          <textarea
            id={messageId}
            rows={2}
            maxLength={500}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t("messagePlaceholder")}
            aria-describedby={`${messageId}-hint`}
            className={inputCls}
          />
          <p id={`${messageId}-hint`} className="text-xs text-muted-foreground">
            {t("messageHint")}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn.primary} disabled={busy} onClick={save}>
              {t("save")}
            </button>
            <button
              type="button"
              className={btn.ghost}
              disabled={busy}
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
