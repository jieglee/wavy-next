import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Navbar from "@/components/landing/navbar";
import Footer from "@/components/landing/footer";
import { PrivacyToc } from "@/components/info/privacy-toc";
import { getPrivacySections, splitBold, type PrivacyBlock } from "@/content/privacy";

/** Teks dengan penanda **tebal**. */
function Rich({ text }: { text: string }) {
  return splitBold(text).map((s, i) =>
    s.bold ? (
      <strong key={i} className="font-semibold text-foreground">
        {s.text}
      </strong>
    ) : (
      <span key={i}>{s.text}</span>
    ),
  );
}

function Blocks({ blocks }: { blocks: PrivacyBlock[] }) {
  return blocks.map((b, i) => {
    if (b.type === "p")
      return (
        <p key={i}>
          <Rich text={b.text} />
        </p>
      );
    if (b.type === "ul")
      return (
        <ul key={i} className="list-disc space-y-2 pl-5 marker:text-muted-foreground">
          {b.items.map((it, j) => (
            <li key={j} className="pl-1">
              <Rich text={it} />
            </li>
          ))}
        </ul>
      );
    if (b.type === "contact")
      return (
        <address key={i} className="not-italic">
          {b.lines.map((line, j) => (
            <span key={j} className={j === 0 ? "block font-semibold text-foreground" : "block"}>
              {line}
            </span>
          ))}
        </address>
      );
    return (
      <ol key={i} className="list-decimal space-y-4 pl-5 marker:font-semibold marker:text-foreground">
        {b.items.map((it, j) => (
          <li key={j} className="space-y-2 pl-1">
            {it.title && <p className="font-semibold text-foreground">{it.title}</p>}
            {it.text && (
              <p>
                <Rich text={it.text} />
              </p>
            )}
            {it.bullets && (
              <ul className="list-disc space-y-2 pl-5 marker:text-muted-foreground">
                {it.bullets.map((x, k) => (
                  <li key={k} className="pl-1">
                    <Rich text={x} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    );
  });
}

/**
 * Kebijakan Privasi, struktur mengikuti halaman Privacy Policy LOKET:
 * navbar situs → breadcrumb kecil + judul kapital ukuran sedang (navy) + garis tipis → dua kolom (lg+):
 * daftar isi sticky ~28% dan artikel ~72%. Mobile: satu kolom, daftar isi jadi accordion di atas artikel.
 * Label UI di messages `InfoPages.privacy`; isi dokumen di `src/content/privacy` (id/en, dipilih dari locale).
 */
export function PrivacyDocument() {
  const t = useTranslations("InfoPages.privacy");
  const sections = getPrivacySections(useLocale());
  const toc = sections.map((s) => ({ id: s.id, label: s.title }));

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 lg:px-8">
        <header className="border-b border-border pb-6 pt-6 sm:pt-8">
          <nav aria-label={t("breadcrumb")} className="text-xs sm:text-sm">
            <ol className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
              <li>
                <Link href="/" className="font-medium text-info hover:underline hover:underline-offset-4">
                  {t("home")}
                </Link>
              </li>
              <li aria-hidden>›</li>
              <li aria-current="page" className="text-foreground/80">
                {t("title")}
              </li>
            </ol>
          </nav>
          <h1 className="mt-3 font-display text-2xl font-extrabold uppercase leading-tight tracking-tight text-foreground sm:text-[1.75rem]">
            {t("title")}
          </h1>
        </header>

        <div className="pb-16 pt-6 lg:grid lg:grid-cols-[minmax(0,28fr)_minmax(0,72fr)] lg:gap-14 lg:pb-24 lg:pt-10">
          <aside>
            <PrivacyToc items={toc} label={t("toc")} />
          </aside>

          <article className="mt-8 min-w-0 space-y-10 text-sm leading-7 text-foreground/80 [overflow-wrap:anywhere] lg:mt-0 lg:text-[15px]">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-32 space-y-4 lg:scroll-mt-24">
                <h2 id={`${s.id}-title`} className="font-display text-lg font-bold leading-snug text-foreground lg:text-xl">
                  <span className="mr-2 text-info">{i + 1}.</span>
                  {s.title}
                </h2>
                <Blocks blocks={s.blocks} />
              </section>
            ))}
          </article>
        </div>
      </div>
      <Footer />
    </div>
  );
}
