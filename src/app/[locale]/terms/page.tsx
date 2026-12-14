import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TermsDocument } from "@/components/info/terms-document";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "InfoPages.terms" });
  return { title: `${t("title")} · Wavy`, description: t("intro") };
}

export default function TermsPage() {
  return <TermsDocument />;
}
