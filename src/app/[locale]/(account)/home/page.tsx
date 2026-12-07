"use client";

import { motion } from "motion/react";
import { useFormatter, useTranslations } from "next-intl";
import { apiGet } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";
import { isUpcoming, useAccountData, useNowMinute } from "@/components/account/account-data";
import { staggerParent } from "@/components/account/account-ui";
import { AccountPageHeader } from "@/components/account/page-header";
import { ForYouCard, NextConcertCard, OrderStatusCard, RecentOrdersCard, StatGrid } from "@/components/account/home-sections";
import type { Concert } from "@/types/type";

// Beranda dasbor akun (DESIGN.md §2.6): konser terdekat, statistik, status pesanan, pesanan terbaru, artis & rekomendasi.
// Semua dari API (data akun bersama di shell + GET /concerts untuk rekomendasi), tanpa data contoh.
export default function AccountHomePage() {
  const t = useTranslations("Account.home");
  const format = useFormatter();
  const now = useNowMinute();
  const { me, tickets } = useAccountData();
  const concerts = useApiResource("acct-home-concerts", () => apiGet<Concert[]>("/concerts"));

  const first = me.data?.name?.trim().split(/\s+/)[0];
  const hour = now ? Number(format.dateTime(now, { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" })) : -1;
  const part = hour < 0 ? "hello" : hour < 11 ? "morning" : hour < 15 ? "afternoon" : hour < 18 ? "evening" : "night";
  const upcoming = new Set((tickets.data ?? []).filter((tk) => now > 0 && isUpcoming(tk.date, now)).map((tk) => tk.event_id)).size;

  const subtitle = now
    ? [
        format.dateTime(now, { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" }),
        tickets.data ? (upcoming ? t("upcoming", { count: upcoming }) : t("noUpcoming")) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : undefined;

  return (
    <>
      <AccountPageHeader title={first ? t(`greeting.${part}`, { name: first }) : t("greeting.fallback")} subtitle={subtitle} />
      <motion.div variants={staggerParent} initial="hidden" animate="show" className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <NextConcertCard now={now} />
        </div>
        <div className="xl:col-span-5">
          <StatGrid now={now} />
        </div>
        <div className="xl:col-span-12">
          <OrderStatusCard now={now} />
        </div>
        <div className="xl:col-span-8">
          <RecentOrdersCard />
        </div>
        <div className="xl:col-span-4">
          <ForYouCard concerts={concerts} now={now} />
        </div>
      </motion.div>
    </>
  );
}
