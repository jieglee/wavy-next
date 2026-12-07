import { Compass, Heart, House, Receipt, Settings, Ticket, UserRound, type LucideIcon } from "lucide-react";

export type AccountNavItem = {
  href: string;
  key: "home" | "tickets" | "orders" | "concerts" | "favorites" | "profile" | "settings";
  icon: LucideIcon;
  /** badge angka dari data akun */
  badge?: "pending";
};

// Menu dasbor customer (DESIGN.md §2.6). Waiting list belum ada di backend (notify-me tanpa daftar), jadi tidak tampil.
// Konser keluar ke halaman publik; Favorit = bagian "Artis yang kamu ikuti" di Beranda.
export const ACCOUNT_NAV: { key: "main" | "explore" | "account"; items: AccountNavItem[] }[] = [
  {
    key: "main",
    items: [
      { href: "/home", key: "home", icon: House },
      { href: "/tickets", key: "tickets", icon: Ticket },
      { href: "/orders", key: "orders", icon: Receipt, badge: "pending" },
    ],
  },
  {
    key: "explore",
    items: [
      { href: "/concerts", key: "concerts", icon: Compass },
      { href: "/home#favorites", key: "favorites", icon: Heart },
    ],
  },
  {
    key: "account",
    items: [
      { href: "/me", key: "profile", icon: UserRound },
      { href: "/settings", key: "settings", icon: Settings },
    ],
  },
];

export const ACCOUNT_NAV_ITEMS = ACCOUNT_NAV.flatMap((g) => g.items);

/** Aktif: path sama atau turunannya. Link dengan hash (Favorit) tidak pernah menandai aktif. */
export const isNavActive = (pathname: string, href: string) =>
  !href.includes("#") && (pathname === href || pathname.startsWith(`${href}/`));
