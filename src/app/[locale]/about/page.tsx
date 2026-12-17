import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AboutPage as AboutWavy } from "@/components/info/about-page";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "InfoPages.about" });
  return { title: `${t("title")} · Wavy`, description: t("intro") };
}

export default function AboutPage() {
  return <AboutWavy />;
}
