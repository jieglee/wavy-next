"use client";

import { Bell } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { apiPost } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { cn } from "@/lib/utils";
import { AsyncContent, EmptyState } from "@/components/states/async-states";
import { useAccountNotifications } from "@/components/account/account-shell";

// Kotak notifikasi (DESIGN §4 Baseline): daftar rapat, klik item = tandai dibaca. Badge di sidebar ikut berkurang.
export default function NotificationsPage() {
  const t = useTranslations("Account.notifications");
  const format = useFormatter();
  const errorMessage = useErrorMessage();
  const notifications = useAccountNotifications();

  async function markRead(id: number) {
    try {
      await apiPost(`/notifications/${id}/read`);
      notifications.mutate((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6 sm:mb-8">
        <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{t("eyebrow")}</p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </header>

      <AsyncContent resource={notifications} loadingRows={3} empty={<EmptyState icon={<Bell className="h-10 w-10" />} title={t("empty")} />}>
        {(list) => (
          <ul className="space-y-2">
            {list.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  disabled={n.read}
                  onClick={() => markRead(n.id)}
                  className={cn(
                    "w-full space-y-1 rounded-xl border p-4 text-left transition-colors",
                    n.read ? "border-border bg-muted opacity-70" : "border-primary/30 bg-background hover:bg-muted"
                  )}
                >
                  <span className="flex items-center gap-2 text-sm font-bold text-foreground">
                    {n.title}
                    {!n.read && <span className="h-2 w-2 rounded-full bg-primary" aria-label={t("unread")} />}
                  </span>
                  <span className="block text-xs text-muted-foreground">{n.message}</span>
                  <span className="block font-mono text-[10px] text-muted-foreground">
                    {format.dateTime(new Date(n.created_at), { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </AsyncContent>
    </div>
  );
}
