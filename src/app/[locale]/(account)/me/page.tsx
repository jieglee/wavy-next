"use client";

import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { useAccountData } from "@/components/account/account-data";
import { glassCard, staggerParent } from "@/components/account/account-ui";
import { AccountPageHeader } from "@/components/account/page-header";
import {
  ContactGroup,
  IdentityGroup,
  NameGroup,
  PersonalGroup,
  ProfileHero,
  type AccountProfile,
} from "@/components/account/profile-sections";
import { cn } from "@/lib/utils";

// Profil gaya Apple ID (DESIGN.md §2.6): foto + nama + email di kiri, grup isian di kanan (tiap grup disimpan sendiri).
// Profil diambil dari data akun bersama (GET /me) supaya nama & foto di sidebar ikut berubah setelah disimpan.
export default function CustomerProfilePage() {
  const t = useTranslations("Account.profile");
  const { me } = useAccountData();
  const onSaved = (p: AccountProfile) => me.mutate(() => p);

  return (
    <>
      <AccountPageHeader title={t("title")} subtitle={t("subtitle")} />
      {me.loading ? (
        <div className={cn(glassCard, "p-5")}>
          <LoadingState rows={5} />
        </div>
      ) : me.error !== undefined || !me.data ? (
        <ErrorState error={me.error} onRetry={me.reload} />
      ) : (
        <motion.div
          variants={staggerParent}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 gap-6 xl:grid-cols-[300px_1fr] xl:items-start xl:gap-8"
        >
          <div className="xl:sticky xl:top-8">
            <ProfileHero profile={me.data} onSaved={onSaved} />
          </div>
          {/* key = id: form tiap grup memulai ulang nilainya kalau akun berganti */}
          <div key={me.data.id} className="min-w-0 space-y-7">
            <NameGroup profile={me.data} onSaved={onSaved} />
            <PersonalGroup profile={me.data} onSaved={onSaved} />
            <ContactGroup profile={me.data} onSaved={onSaved} />
            <IdentityGroup profile={me.data} onSaved={onSaved} />
          </div>
        </motion.div>
      )}
    </>
  );
}
