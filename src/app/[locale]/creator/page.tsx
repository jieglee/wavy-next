import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Navbar from "@/components/landing/navbar";
import Footer from "@/components/landing/footer";
import ScrollToTop from "@/components/scroll-to-top";
import { CreatorHero } from "@/components/creator/creator-hero";
import {
  CreatorCta,
  CreatorFaq,
  CreatorFeatures,
  CreatorSteps,
} from "@/components/creator/creator-sections";
import { CreatorShowcase } from "@/components/creator/creator-showcase";
import { CreatorEstimator } from "@/components/creator/creator-estimator";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Creator" });
  return { title: t("metaTitle"), description: t("hero.subtitle") };
}

// Landing kerja sama (link "Kerjasama dengan kami" di navbar): hero interaktif → event yang tayang →
// kalkulator penjualan → fitur → langkah mulai → FAQ → CTA. CTA mengarah ke login portal admin.
export default function CreatorPage() {
  return (
    <>
      <Navbar />
      <main className="flex-1 overflow-x-clip">
        <CreatorHero />
        <CreatorShowcase />
        <CreatorEstimator />
        <CreatorFeatures />
        <CreatorSteps />
        <CreatorFaq />
        <CreatorCta />
      </main>
      <Footer />
      <ScrollToTop />
    </>
  );
}
