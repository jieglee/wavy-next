import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Navbar from "@/components/landing/navbar";
import Footer from "@/components/landing/footer";
import ScrollToTop from "@/components/scroll-to-top";
import { PricingBanner, PricingCalculator, PricingFees } from "@/components/creator/creator-pricing";
import { CreatorCta } from "@/components/creator/creator-sections";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Creator.pricing" });
  return { title: t("metaTitle"), description: t("banner.subtitle") };
}

// Kalkulator pendapatan event (tujuan tombol "Coba Hitung Sendiri" di /creator):
// hero (satu-satunya yang pakai gambar latar) → biaya layanan → kalkulator + ringkasan → CTA warna solid.
export default function CreatorPricingPage() {
  return (
    <>
      <Navbar variant="creator" />
      <main className="flex-1 overflow-x-clip">
        <PricingBanner />
        <PricingFees />
        <PricingCalculator />
        <CreatorCta />
      </main>
      <Footer />
      <ScrollToTop />
    </>
  );
}
