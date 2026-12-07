"use client";

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { apiGet } from "@/lib/api";
import type { CustomerProfile } from "@/lib/profile";
import { useApiResource, type ApiResource } from "@/hooks/use-api-resource";
import { useAuthToken } from "@/hooks/use-auth-session";
import type { FavoritesResponse, Order, Ticket } from "@/types/type";
import { getPreferences, type Preferences } from "@/lib/preferences";

/** GET /notifications (wavy-backend notification.service) */
export type CustomerNotification = { id: number; title: string; message: string; read: boolean; created_at: string };

type AccountData = {
  me: ApiResource<CustomerProfile>;
  tickets: ApiResource<Ticket[]>;
  orders: ApiResource<Order[]>;
  notifications: ApiResource<CustomerNotification[]>;
  favorites: ApiResource<FavoritesResponse>;
  /** Pengaturan akun (GET /me/preferences): disinkronkan ke perangkat oleh shell */
  prefs: ApiResource<Preferences>;
  /** order menunggu bayar yang belum lewat batas waktu */
  pendingCount: number;
  unreadCount: number;
  /** tiket konser terdekat (acara belum lewat), untuk kartu Beranda & wallpaper */
  nextTicket: Ticket | null;
  /** jumlah tiket milik user untuk konser terdekat itu */
  nextTicketCount: number;
};

const Ctx = createContext<AccountData | null>(null);

// acara dianggap masih "akan datang" sampai 6 jam setelah jam mulai (konser yang sedang berjalan tetap tampil)
const ONGOING_MS = 6 * 60 * 60 * 1000;

// jam sekarang diambil sekali per menit lewat external store, supaya render tetap murni
let minuteNow = 0;
const subscribeMinute = (cb: () => void) => {
  const id = setInterval(() => {
    minuteNow = Date.now();
    cb();
  }, 60_000);
  return () => clearInterval(id);
};
const readMinute = () => (minuteNow ||= Date.now());

export const isUpcoming = (date: string, now: number) => new Date(date).getTime() + ONGOING_MS > now;

export function useNowMinute() {
  return useSyncExternalStore(subscribeMinute, readMinute, () => 0);
}

/**
 * Data akun yang dipakai bersama oleh shell (badge, wallpaper) dan Beranda, supaya tiap endpoint
 * hanya diminta sekali. Token null (server / hidrasi pertama) -> semua resource loading.
 */
export function AccountDataProvider({ children }: { children: ReactNode }) {
  const authed = !!useAuthToken();
  const me = useApiResource(authed ? "acct-me" : null, () => apiGet<CustomerProfile>("/me"));
  const tickets = useApiResource(authed ? "acct-tickets" : null, () => apiGet<Ticket[]>("/tickets"));
  const orders = useApiResource(authed ? "acct-orders" : null, () => apiGet<Order[]>("/orders/history"));
  const notifications = useApiResource(authed ? "acct-notifications" : null, () =>
    apiGet<CustomerNotification[]>("/notifications")
  );
  const favorites = useApiResource(authed ? "acct-favorites" : null, () => apiGet<FavoritesResponse>("/favorites"));
  const prefs = useApiResource(authed ? "acct-prefs" : null, getPreferences);
  const now = useNowMinute();

  const derived = useMemo(() => {
    const pendingCount = (orders.data ?? []).filter(
      (o) => o.status === "pending_payment" && (!o.expires_at || new Date(o.expires_at).getTime() > now)
    ).length;
    const unreadCount = (notifications.data ?? []).filter((n) => !n.read).length;
    const upcoming = (tickets.data ?? [])
      .filter((t) => now > 0 && isUpcoming(t.date, now))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const nextTicket = upcoming[0] ?? null;
    const nextTicketCount = nextTicket ? upcoming.filter((t) => t.event_id === nextTicket.event_id).length : 0;
    return { pendingCount, unreadCount, nextTicket, nextTicketCount };
  }, [orders.data, notifications.data, tickets.data, now]);

  const value = useMemo(
    () => ({ me, tickets, orders, notifications, favorites, prefs, ...derived }),
    [me, tickets, orders, notifications, favorites, prefs, derived]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAccountData() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAccountData harus di dalam AccountDataProvider");
  return v;
}
