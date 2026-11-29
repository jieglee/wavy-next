"use client";

import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { BackstageAuthLayout } from "@/components/backstage/backstage-auth-layout";
import { BackstageLoginForm } from "@/components/backstage/backstage-login-form";

export default function CreatorLoginPage() {
  const t = useTranslations("Creator.login");
  return (
    <BackstageAuthLayout
      title={t("titleOrganizer")}
      subtitle={t("subtitleOrganizer")}
      back={{ href: "/creator", label: t("backCreator") }}
    >
      <Suspense>
        <BackstageLoginForm role="organizer" />
      </Suspense>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("noAccount")}{" "}
        <Link href="/creator/register" className="font-semibold text-primary hover:underline">
          {t("registerLink")}
        </Link>
      </p>
    </BackstageAuthLayout>
  );
}
