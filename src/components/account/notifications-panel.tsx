"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BellOff, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { apiPost } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { cn } from "@/lib/utils";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { useAccountData, useNowMinute } from "./account-data";
import { glassCard, SPRING } from "./account-ui";

/** Panel notifikasi (GET /notifications). Klik notifikasi belum dibaca -> POST /notifications/:id/read. */
export function NotificationsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("Account.notifications");
  const format = useFormatter();
  const errorMessage = useErrorMessage();
  const { notifications } = useAccountData();
  const now = useNowMinute();

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, [open, onClose]);

  async function markRead(id: number) {
    notifications.mutate((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await apiPost(`/notifications/${id}/read`, {});
    } catch (e) {
      notifications.mutate((list) => list.map((n) => (n.id === id ? { ...n, read: false } : n)));
      toast.error(errorMessage(e));
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[55]">
          <motion.button
            type="button"
            aria-label={t("close")}
            onClick={onClose}
            className="absolute inset-0 bg-foreground/20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={t("title")}
            initial={{ x: "105%" }}
            animate={{ x: 0 }}
            exit={{ x: "105%" }}
            transition={SPRING}
            className={cn(
              glassCard,
              "absolute inset-y-3 right-3 flex w-[min(380px,calc(100vw-24px))] flex-col overflow-hidden bg-popover/90 shadow-2xl shadow-foreground/15"
            )}
          >
            <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <h2 className="text-[17px] font-semibold tracking-tight text-foreground">{t("title")}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={t("close")}
                className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              {notifications.loading ? (
                <LoadingState rows={3} />
              ) : notifications.error !== undefined || !notifications.data ? (
                <ErrorState error={notifications.error} onRetry={notifications.reload} className="border-0 bg-transparent" />
              ) : notifications.data.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-16 text-center">
                  <BellOff className="h-8 w-8 text-muted-foreground" />
                  <p className="mt-3 text-sm font-semibold text-foreground">{t("emptyTitle")}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{t("emptyDescription")}</p>
                </div>
              ) : (
                <ul className="space-y-0.5">
                  {notifications.data.map((n) => (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => !n.read && markRead(n.id)}
                        aria-label={n.read ? undefined : t("markRead", { title: n.title })}
                        className={cn(
                          "flex w-full gap-3 rounded-xl px-3 py-3 text-left transition-colors",
                          n.read ? "cursor-default" : "hover:bg-foreground/[0.05]"
                        )}
                      >
                        <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-starburst")} aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className={cn("block text-sm text-foreground", !n.read && "font-semibold")}>{n.title}</span>
                          <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{n.message}</span>
                          <span className="mt-1 block text-[11px] text-muted-foreground">
                            {format.relativeTime(new Date(n.created_at), now)}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
