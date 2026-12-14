import { Fragment } from "react";
import { useLocale, useTranslations } from "next-intl";
import Footer from "@/components/landing/footer";
import Navbar from "@/components/landing/navbar";
import { TermsBackButton } from "@/components/info/terms-back-button";
import { TermsNav, type TermsNavItem } from "@/components/info/terms-nav";
import { Link } from "@/i18n/navigation";
import { getTermsParts, type TermsBlock } from "@/content/terms";

function Blocks({ blocks }: { blocks: TermsBlock[] }) {
  return blocks.map((b, i) => {
    if (b.type === "ol") {
      return (
        <ol key={i} className="list-decimal space-y-5 pl-6 marker:font-medium marker:text-foreground/80 lg:pl-7">
          {b.items.map((item, j) => (
            <li key={j} className="pl-1">
              {item.text}
              {item.sub && (
                <ol className="mt-4 list-[lower-alpha] space-y-3 pl-7 lg:pl-8">
                  {item.sub.map((s, k) => (
                    <li key={k} className="pl-1">
                      {s}
                    </li>
                  ))}
                </ol>
              )}
              {item.paras && (
                <div className="mt-4 space-y-4">
                  {item.paras.map((s, k) => (
                    <p key={k}>{s}</p>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ol>
      );
    }
    if (b.type === "h") {
      return (
        <p key={i} className="pt-1 font-bold text-foreground">
          {b.text}
        </p>
      );
    }
    return (
      <p key={i} className={b.type === "strong" ? "font-bold text-foreground" : undefined}>
        {b.text}
      </p>
    );
  });
}

// Anchor bagian sesuai urutan di dokumen (Kreator Event lalu Pembeli, sama di id/en).
const PART_IDS = ["event-creator", "buyer"];
const partId = (i: number) => PART_IDS[i] ?? `part-${i}`;

/**
 * Syarat dan Ketentuan: satu dokumen legal panjang (Kreator Event + Pembeli), dibaca dengan scroll.
 * Mobile (< lg): header sticky 84px (kembali + judul), satu kolom px-7 rata kiri, garis pemisah antarbagian.
 * Desktop (lg+): navbar situs, breadcrumb + judul kapital 36px, garis selebar halaman, lalu dua kolom 35/65 — navigasi bagian (sticky) dan dokumen.
 * Label UI di messages `InfoPages.terms`; isi dokumen di `src/content/terms` (id/en, dipilih dari locale).
 */
export function TermsDocument() {
  const t = useTranslations("InfoPages.terms");
  const parts = getTermsParts(useLocale());
  const nav: TermsNavItem[] = parts.map((p, i) => ({ id: partId(i), label: p.title }));

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Navbar situs hanya di desktop (mobile pakai header kembali); `contents` agar sticky-nya tetap terhadap halaman. */}
      <div className="hidden lg:contents">
        <Navbar />
      </div>
      <header className="sticky top-0 z-30 border-b border-border bg-background shadow-sm lg:hidden">
        <div className="mx-auto flex h-[84px] w-full max-w-3xl items-center gap-3 px-7">
          <TermsBackButton label={t("back")} />
          <p className="line-clamp-2 min-w-0 font-display text-[clamp(21px,6vw,26px)] font-bold leading-tight text-foreground">{t("title")}</p>
        </div>
      </header>

      <div className="hidden border-b border-border lg:block">
        <div className="mx-auto w-full max-w-7xl px-10 pb-10 pt-8">
          <nav aria-label={t("breadcrumb")} className="text-base">
            <ol className="flex items-center gap-2 text-muted-foreground">
              <li>
                <Link href="/" className="font-medium text-info underline underline-offset-4 hover:brightness-110">
                  {t("home")}
                </Link>
              </li>
              <li aria-hidden>‹</li>
              <li aria-current="page" className="text-foreground/80">
                {t("title")}
              </li>
            </ol>
          </nav>
          <h1 className="mt-6 font-display text-4xl font-extrabold uppercase leading-tight tracking-tight text-foreground">
            {t("title")}
          </h1>
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl flex-1 px-7 pb-16 pt-8 lg:grid lg:max-w-7xl lg:grid-cols-[minmax(0,35fr)_minmax(0,65fr)] lg:gap-10 lg:px-10 lg:pb-24 lg:pt-16">
        <aside className="hidden lg:block">
          <TermsNav items={nav} initial={partId(0)} label={t("navLabel")} />
        </aside>

        <main className="min-w-0 text-left text-base leading-[1.65] text-foreground/80 [overflow-wrap:anywhere] sm:text-[17px] lg:text-justify lg:text-[19px] lg:leading-[1.7] lg:hyphens-auto">
          <h1 className="sr-only lg:hidden">{t("title")}</h1>

          {parts.map((part, i) => (
            <Fragment key={part.title}>
              {i > 0 && <hr className="my-10 border-border lg:my-16" />}
              <section
                id={partId(i)}
                aria-labelledby={`${partId(i)}-title`}
                className="scroll-mt-28 space-y-5 lg:scroll-mt-24 lg:space-y-6"
              >
                <h2
                  id={`${partId(i)}-title`}
                  className="text-left font-display text-[34px] font-bold leading-tight tracking-tight text-foreground/85 lg:text-[32px] lg:text-foreground"
                >
                  {part.title}
                </h2>
                <Blocks blocks={part.intro} />
                {part.sections.map((s) => (
                  <div key={s.title} className="space-y-5 pt-4 lg:space-y-6 lg:pt-6">
                    <h3 className="text-left font-display text-2xl font-bold leading-snug text-foreground lg:text-[28px]">{s.title}</h3>
                    <Blocks blocks={s.blocks} />
                  </div>
                ))}
              </section>
            </Fragment>
          ))}
        </main>
      </div>
      <Footer />
    </div>
  );
}
