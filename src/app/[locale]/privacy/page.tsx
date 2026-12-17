import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PrivacyDocument } from "@/components/info/privacy-document";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "InfoPages.privacy" });
  return { title: `${t("title")} · Wavy`, description: t("intro") };
}

export default function PrivacyPage() {
  return <PrivacyDocument />;
}
