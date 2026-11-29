import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CreatorPlaceholder } from "@/components/backstage/creator-placeholder";

// Placeholder "Kerja sama". Landing EO yang sebenarnya dibuat di branch lain dan akan menggantikan isi file ini;
// cukup pertahankan tombol Daftar (/creator/register) & Masuk (/creator/login).
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Creator.landing" });
  return { title: `${t("title")} · Wavy`, description: t("subtitle") };
}

export default function CreatorPage() {
  return <CreatorPlaceholder />;
}
