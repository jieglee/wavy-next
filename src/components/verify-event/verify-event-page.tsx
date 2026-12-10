import Image from "next/image";
import { useTranslations } from "next-intl";
import Navbar from "@/components/landing/navbar";
import Footer from "@/components/landing/footer";
import { vt323 } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { VerifyUrlCard } from "./verify-url-card";
import { siteImage } from "@/lib/site-assets";

type Step = { title: string; lead: string; body: string };

/**
 * Halaman Verifikasi Halaman Event (/verify-event).
 * Susunan: banner `verify-banner` penuh lebar + judul pixel → kartu verifikasi URL yang menumpuk
 * ke bawah banner → section panduan (3 kartu: horizontal di desktop, vertikal di mobile).
 */
export function VerifyEventPage() {
  const t = useTranslations("VerifyEvent");
  const steps = t.raw("steps") as Step[];

  return (
    <div className={cn(vt323.variable, "flex min-h-screen flex-col overflow-x-clip bg-background")}>
      <Navbar />
      <main className="flex-1">
        {/* Banner */}
        <section className="relative isolate h-[400px] overflow-hidden sm:h-[420px] lg:h-auto lg:aspect-[3/1] lg:max-h-[500px] lg:min-h-[420px]">
          <Image
            src={siteImage("banner/verify-banner")}
            alt={t("bannerAlt")}
            fill
            priority
            sizes="100vw"
            className="-z-20 object-cover object-[78%_center] lg:object-center"
          />
          {/* lapisan gelap tipis agar teks putih tetap kontras; tidak menutupi tokoh di kanan */}
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-gradient-to-b from-foreground/70 via-foreground/35 to-transparent lg:bg-gradient-to-r lg:from-foreground/55 lg:via-foreground/15 lg:to-transparent"
          />
          <div className="mx-auto w-full max-w-6xl px-4 pt-10 sm:px-6 sm:pt-14 lg:flex lg:h-full lg:items-center lg:px-8 lg:pb-24 lg:pt-0">
            <div className="max-w-xl">
              <h1 className="font-pixel text-5xl font-normal leading-[0.95] text-white drop-shadow-md sm:text-6xl lg:text-[5.5rem]">
                {t("title")}
              </h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-white/90 drop-shadow sm:text-base sm:leading-7">{t("intro")}</p>
            </div>
          </div>
        </section>

        {/* Kartu verifikasi: menumpuk ke bagian bawah banner */}
        <div className="relative z-10 mx-auto -mt-20 w-full max-w-6xl px-4 sm:-mt-24 sm:px-6 lg:px-8">
          <VerifyUrlCard />
        </div>

        {/* Panduan keamanan tiket */}
        <section className="mt-12 bg-pastel-blue py-12 sm:mt-16 sm:py-16">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-4 lg:grid-cols-2 lg:items-end lg:gap-12">
              <h2 className="font-pixel text-4xl font-normal leading-none text-foreground sm:text-[2.75rem] lg:text-5xl">
                {t("guideTitle")}
              </h2>
              <p className="max-w-lg text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">{t("guideIntro")}</p>
            </div>

            <ol className="mt-8 grid gap-4 sm:mt-10 md:grid-cols-3 md:gap-5">
              {steps.map((s, i) => (
                <li
                  key={s.title}
                  className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6"
                >
                  <span
                    aria-hidden
                    className="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-glow font-pixel text-3xl font-normal leading-none text-primary-foreground shadow-sm"
                  >
                    {i + 1}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-foreground">{s.title}</h3>
                  <p className="mt-2 text-sm font-semibold text-info">{s.lead}</p>
                  <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
