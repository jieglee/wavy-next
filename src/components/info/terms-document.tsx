import { Fragment } from "react";
import { useLocale, useTranslations } from "next-intl";
import Footer from "@/components/landing/footer";
import { TermsBackButton } from "@/components/info/terms-back-button";
import { getTermsParts, type TermsBlock } from "@/content/terms";

function Blocks({ blocks }: { blocks: TermsBlock[] }) {
  return blocks.map((b, i) => {
    if (b.type === "ol") {
      return (
        <ol key={i} className="list-decimal space-y-3 pl-6 marker:font-medium marker:text-foreground/80">
          {b.items.map((item, j) => (
            <li key={j} className="pl-1">
              {item.text}
              {item.sub && (
                <ol className="mt-2 list-[lower-alpha] space-y-2 pl-6">
                  {item.sub.map((s, k) => (
                    <li key={k} className="pl-1">
                      {s}
                    </li>
                  ))}
                </ol>
              )}
              {item.paras && (
                <div className="mt-3 space-y-3">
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

/**
 * Syarat dan Ketentuan: satu dokumen legal panjang (Pembeli + Kreator Event), dibaca dengan scroll.
 * Grid: baseline — satu kolom baca max ~42rem, header sticky dengan tombol kembali, teks rata kanan-kiri.
 * Label UI di messages `InfoPages.terms`; isi dokumen di `src/content/terms` (id/en, dipilih dari locale).
 */
export function TermsDocument() {
  const t = useTranslations("InfoPages.terms");
  const common = useTranslations("InfoPages");
  const parts = getTermsParts(useLocale());

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/85">
        <div className="mx-auto flex h-14 w-full max-w-2xl items-center gap-2 px-4 sm:h-16 sm:px-7">
          <TermsBackButton label={t("back")} />
          <p className="min-w-0 truncate font-display text-lg font-bold text-foreground sm:text-xl">{t("title")}</p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-7 pb-16 pt-8 text-justify text-base leading-7 text-foreground/80 hyphens-auto [overflow-wrap:anywhere] sm:pt-10 sm:text-[17px] sm:leading-8">
        <h1 className="text-left font-display text-[26px] font-bold leading-tight tracking-tight text-foreground sm:text-[32px]">
          {t("title")}
        </h1>
        <p className="mt-2 text-left text-sm text-muted-foreground">{common("updated", { date: t("updated") })}</p>

        {parts.map((part, i) => (
          <Fragment key={part.title}>
            <hr className="my-8 border-border sm:my-10" />
            <section aria-labelledby={`terms-part-${i}`} className="space-y-5">
              <h2
                id={`terms-part-${i}`}
                className="text-left font-display text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-[28px]"
              >
                {part.title}
              </h2>
              <Blocks blocks={part.intro} />
              {part.sections.map((s) => (
                <div key={s.title} className="space-y-4 pt-3">
                  <h3 className="text-left font-display text-lg font-bold leading-snug text-foreground sm:text-xl">{s.title}</h3>
                  <Blocks blocks={s.blocks} />
                </div>
              ))}
            </section>
          </Fragment>
        ))}
      </main>
      <Footer />
    </div>
  );
}
