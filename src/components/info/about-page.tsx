import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Navbar from "@/components/landing/navbar";
import Footer from "@/components/landing/footer";
import { siteImage } from "@/lib/site-assets";

type Fact = { label: string; value: string };

/**
 * Tentang Wavy, struktur mengikuti halaman Tentang LOKET:
 * navbar situs → hero lebar (gambar latar & overlay sama dengan hero /creator/pricing) berisi breadcrumb,
 * judul kapital, dan deskripsi singkat → isi editorial satu kolom di latar putih (tanpa card per paragraf),
 * diakhiri paragraf penutup yang sedikit lebih menonjol.
 * Teks di messages `InfoPages.about` (id/en).
 */
export function AboutPage() {
  const t = useTranslations("InfoPages.about");
  const paragraphs = t.raw("paragraphs") as string[];
  const facts = t.raw("facts") as Fact[];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main className="flex-1 overflow-x-clip">
        <section
          className="relative isolate overflow-hidden border-b border-border bg-background bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url(${siteImage("banner/background-creator-pricing")})` }}
        >
          {/* overlay yang sama dengan hero creator pricing: menebal di sisi teks supaya tetap terbaca */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              background:
                "linear-gradient(90deg, color-mix(in oklab, var(--background) 55%, transparent), color-mix(in oklab, var(--background) 10%, transparent) 70%)",
            }}
          />
          <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
            <nav aria-label={t("breadcrumb")} className="text-sm sm:text-base">
              <ol className="flex flex-wrap items-center gap-2 text-foreground/70">
                <li>
                  <Link href="/" className="font-medium text-info underline underline-offset-4 hover:brightness-110">
                    {t("home")}
                  </Link>
                </li>
                <li aria-hidden>›</li>
                <li aria-current="page" className="text-foreground/80">
                  {t("title")}
                </li>
              </ol>
            </nav>
            <h1 className="mt-5 font-display text-3xl font-extrabold uppercase leading-tight tracking-tight text-foreground sm:text-[2.75rem]">
              {t("title")}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-foreground/75 sm:text-lg sm:leading-8">{t("intro")}</p>
          </div>
        </section>

        <article className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
          {/* fakta singkat: kapan & dari mana Wavy berawal */}
          <dl className="grid gap-4 border-b border-border pb-8 sm:grid-cols-2 sm:gap-8">
            {facts.map((f) => (
              <div key={f.label} className="border-l-2 border-primary pl-4">
                <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{f.label}</dt>
                <dd className="mt-1 font-display text-lg font-bold leading-snug text-foreground">{f.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 space-y-6 text-base leading-[1.8] text-foreground/80 sm:text-[17px]">
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>

          <p className="mt-10 border-t border-border pt-8 font-display text-xl font-bold leading-relaxed text-foreground sm:text-2xl sm:leading-relaxed">
            <span className="bg-linear-to-r from-primary to-info bg-clip-text text-transparent">{t("closingLead")}</span>{" "}
            {t("closing")}
          </p>
        </article>
      </main>
      <Footer />
    </div>
  );
}
