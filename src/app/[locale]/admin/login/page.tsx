"use client";

import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { BackstageAuthLayout } from "@/components/backstage/backstage-auth-layout";
import { BackstageLoginForm } from "@/components/backstage/backstage-login-form";

// Pintu masuk admin ke portal yang sama dengan EO (/backstage), keputusan §11 C.
export default function AdminLoginPage() {
  const t = useTranslations("Admin.login");
  return (
    <BackstageAuthLayout title={t("title")} subtitle={t("subtitle")}>
      <Suspense>
        <BackstageLoginForm role="admin" />
      </Suspense>
    </BackstageAuthLayout>
  );
}
