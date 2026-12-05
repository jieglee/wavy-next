import { Link } from "@/i18n/navigation"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { WavyIcon } from "@/components/landing/wavy-icon"
import { SHOW_PAYMENT_LOGOS, SHOW_SOCIAL_LINKS } from "@/lib/features"
import { FooterColumn, FooterColumns } from "@/components/landing/footer-motion"

// Hanya metode yang dipakai di Midtrans Snap sandbox (docs/MIDTRANS.md §4):
// BCA Virtual Account, QRIS, GoPay, kartu kredit (Visa/Mastercard).
// Logo lain di paymentLogos disimpan untuk saat metodenya diaktifkan.
const paymentMethods = ["QRIS", "BCA", "GoPay", "Visa", "Mastercard"]

const paymentLogos: Record<string, { src: string; width: number; height: number }> = {
  QRIS: { src: "/images/footer/Logo_QRIS.svg.webp", width: 3840, height: 1456 },
  BCA: { src: "/images/footer/Bank_Central_Asia.svg.webp", width: 3840, height: 1204 },
  BRI: { src: "/images/footer/bri.png", width: 658, height: 370 },
  BNI: { src: "/images/footer/Bank_Negara_Indonesia_logo.svg.webp", width: 3840, height: 1113 },
  Mandiri: { src: "/images/footer/Bank_Mandiri_logo_2016.svg.webp", width: 3840, height: 1121 },
  BSI: { src: "/images/footer/Bank_Syariah_Indonesia.svg.webp", width: 960, height: 268 },
  GoPay: { src: "/images/footer/Gopay_logo.svg.webp", width: 3840, height: 976 },
  OVO: { src: "/images/footer/Logo_ovo_purple.svg.webp", width: 960, height: 300 },
  DANA: { src: "/images/footer/Dana_logo.png", width: 480, height: 141 },
  ShopeePay: { src: "/images/footer/shopeepay.png", width: 842, height: 370 },
  Visa: { src: "/images/footer/Visa_Inc._logo_(2021–present).svg.webp", width: 3840, height: 1247 },
  Mastercard: { src: "/images/footer/Mastercard-logo.svg.webp", width: 3840, height: 2983 },
  Alfamart: { src: "/images/footer/ALFAMART_LOGO_BARU.png", width: 998, height: 370 },
  Indomaret: { src: "/images/footer/Logo_Indomaret.png", width: 1280, height: 448 },
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  )
}

// TikTok belum ada di lucide-react versi ini, jadi dibikin manual
function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M16.6 5.82a4.28 4.28 0 0 1-3.14-1.4v9.53a5.24 5.24 0 1 1-4.53-5.19v2.4a2.84 2.84 0 1 0 1.98 2.7V2h2.55a4.28 4.28 0 0 0 4.28 4.28v2.4a6.6 6.6 0 0 1-1.14-.1z" />
    </svg>
  )
}

// Threads belum ada di lucide-react versi ini, jadi dibikin manual
function ThreadsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12.2 22c-2.7 0-4.9-.8-6.5-2.4-1.6-1.7-2.5-4.1-2.5-7.2v-.8c0-3.1.9-5.5 2.5-7.2C7.3 2.8 9.5 2 12.2 2c2.2 0 4 .6 5.4 1.7 1.3 1.1 2.1 2.6 2.4 4.5l-2.1.3c-.2-1.3-.8-2.4-1.7-3.1-.9-.7-2.2-1.1-3.8-1.1-2 0-3.6.6-4.7 1.8-1.1 1.2-1.7 2.9-1.7 5.1v.6c0 2.2.6 3.9 1.7 5.1 1.1 1.2 2.7 1.8 4.7 1.8 1.7 0 3-.5 3.9-1.4.8-.7 1.2-1.7 1.3-2.9-.3.1-.7.2-1.1.3-.6.1-1.2.2-1.9.2-1.4 0-2.5-.3-3.3-1-.8-.7-1.2-1.6-1.2-2.7 0-1.1.4-2 1.3-2.7.9-.7 2.1-1 3.6-1 .7 0 1.4.1 2 .2.1-.6.1-1.3-.1-1.9-.3-.9-1.1-1.5-2.4-1.5-1 0-1.9.3-2.5 1l-1.8-1.2c1-1.3 2.5-2 4.4-2 1.9 0 3.4.7 4.1 2.1.5.9.6 2 .4 3.3.9.5 1.6 1.1 2 1.9.6 1.1.7 2.5.2 3.9-.7 2.1-2.7 4.5-6.6 4.5zm.6-9.1c-.9 0-1.6.2-2 .5-.4.3-.6.6-.6 1.1 0 .5.2.8.6 1.1.4.3 1 .4 1.7.4.6 0 1.1-.1 1.6-.2.4-.1.8-.3 1.1-.5 0-.9-.2-1.6-.6-2-.4-.3-1-.4-1.8-.4z" />
    </svg>
  )
}

// href null = halaman belum ada; link disembunyikan sampai tujuannya nyata (bukan "#")
// label = nama merek media sosial, sama di semua bahasa
const socials = [
  { icon: InstagramIcon, href: null, label: "Instagram" },
  { icon: FacebookIcon, href: null, label: "Facebook" },
  { icon: TikTokIcon, href: null, label: "TikTok" },
  { icon: ThreadsIcon, href: null, label: "Threads" },
] satisfies { icon: (p: { className?: string }) => React.ReactNode; href: string | null; label: string }[]

type FooterLink = { label: string; href: string | null }
const withTarget = (links: FooterLink[]) =>
  links.filter((l): l is { label: string; href: string } => l.href !== null)

// kelas statis supaya terbaca Tailwind
const smCols: Record<number, string> = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
  5: "sm:grid-cols-3 lg:grid-cols-5",
}

export default function Footer() {
  const t = useTranslations("Footer");
  const aboutLinks = withTarget([
    { label: t("aboutUs"), href: "/about" },
    { label: t("verifyEvent"), href: "/verify-event" },
  ]);

  const creatorLinks = withTarget([
    { label: t("creatorPricing"), href: "/creator/pricing" },
    { label: t("partnerWithUs"), href: "/creator" },
  ]);

  const panduanLinks = withTarget([
    { label: t("howToBuy"), href: "/how-to-buy" },
    { label: t("ticketProtection"), href: null },
  ]);

  const legalLinks = withTarget([
    { label: t("privacy"), href: "/privacy" },
    { label: t("terms"), href: "/terms" },
    { label: t("partner"), href: "/creator" },
    { label: t("adminPortal"), href: "/admin/login" },
  ]);

  const visibleSocials = SHOW_SOCIAL_LINKS ? socials.filter((s) => s.href !== null) : [];
  const columns =
    1 + (aboutLinks.length ? 1 : 0) + (creatorLinks.length ? 1 : 0) + (panduanLinks.length ? 1 : 0) + (SHOW_PAYMENT_LOGOS ? 1 : 0);

  return (
    <footer className="border-t border-border px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <FooterColumns className={`grid grid-cols-2 gap-10 ${smCols[columns]}`}>
          {/* Brand + Social */}
          <FooterColumn className="col-span-2 sm:col-span-1">
            <p className="font-display text-xs font-bold uppercase tracking-wide bg-gradient-to-r from-primary to-primary-glow bg-clip-text text-transparent">
              {t("everyConcert")}
            </p>
            <Link href="/" className="mt-1 flex items-center gap-2 font-display text-2xl font-bold tracking-tight text-foreground">
              <WavyIcon size={26} />
              Wavy
            </Link>

            {visibleSocials.length > 0 && (
              <>
                <p className="mt-6 text-sm font-semibold text-foreground">{t("followUs")}</p>
                <div className="mt-3 flex items-center gap-3">
                  {visibleSocials.map(({ icon: Icon, href, label }) => (
                    <a
                      key={label}
                      href={href!}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={label}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                    >
                      <Icon className="h-4 w-4" />
                    </a>
                  ))}
                </div>
              </>
            )}
          </FooterColumn>

          {/* Tentang Wavy */}
          {aboutLinks.length > 0 && (
          <FooterColumn>
            <p className="font-display text-sm font-semibold text-foreground">{t("aboutWavy")}</p>
            <nav className="mt-4 flex flex-col gap-3">
              {aboutLinks.map((l) => (
                <Link
                  key={l.label}
                  href={l.href}
                  className="text-sm text-muted-foreground transition-[color,translate] duration-200 ease-out hover:text-foreground motion-safe:hover:translate-x-1"
                >
                  {l.label}
                </Link>
              ))}
            </nav>
          </FooterColumn>
          )}

          {/* Event Creator */}
          {creatorLinks.length > 0 && (
          <FooterColumn>
            <p className="font-display text-sm font-semibold text-foreground">{t("eventCreator")}</p>
            <nav className="mt-4 flex flex-col gap-3">
              {creatorLinks.map((l) => (
                <Link
                  key={l.label}
                  href={l.href}
                  className="text-sm text-muted-foreground transition-[color,translate] duration-200 ease-out hover:text-foreground motion-safe:hover:translate-x-1"
                >
                  {l.label}
                </Link>
              ))}
            </nav>
          </FooterColumn>
          )}

          {/* Panduan */}
          {panduanLinks.length > 0 && (
          <FooterColumn>
            <p className="font-display text-sm font-semibold text-foreground">{t("guide")}</p>
            <nav className="mt-4 flex flex-col gap-3">
              {panduanLinks.map((l) => (
                <Link
                  key={l.label}
                  href={l.href}
                  className="text-sm text-muted-foreground transition-[color,translate] duration-200 ease-out hover:text-foreground motion-safe:hover:translate-x-1"
                >
                  {l.label}
                </Link>
              ))}
            </nav>
          </FooterColumn>
          )}

          {/* Pilihan Pembayaran */}
          {SHOW_PAYMENT_LOGOS && (
          <FooterColumn className="col-span-2 sm:col-span-1">
            <p className="font-display text-sm font-semibold text-foreground">
              {t("paymentOptions")}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {paymentMethods.map((method, i) => (
                <span
                  key={method}
                  className={`flex items-center justify-center rounded-md bg-muted px-2.5 py-1.5 font-mono text-[0.65rem] font-medium text-muted-foreground transition-all duration-200 ring-1 ring-transparent hover:-translate-y-0.5 hover:text-foreground ${
                    i % 2 === 0
                      ? "hover:ring-primary/60 hover:shadow-[0_4px_16px_color-mix(in_oklab,var(--primary)_25%,transparent)]"
                      : "hover:ring-primary-glow/60 hover:shadow-[0_4px_16px_color-mix(in_oklab,var(--primary-glow)_25%,transparent)]"
                  }`}
                >
                  {paymentLogos[method] ? (
                    <Image
                      src={paymentLogos[method].src}
                      alt={method}
                      width={paymentLogos[method].width}
                      height={paymentLogos[method].height}
                      className="h-4 w-auto"
                    />
                  ) : (
                    method
                  )}
                </span>
              ))}
            </div>
          </FooterColumn>
          )}
        </FooterColumns>

        {/* Bottom bar */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} Wavy. {t("rights")}
          </p>
          {legalLinks.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
              {legalLinks.map((l) => (
                <Link key={l.label} href={l.href} className="whitespace-nowrap text-xs text-muted-foreground transition-[color,translate] duration-200 ease-out hover:text-foreground motion-safe:hover:-translate-y-0.5">
                  {l.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  )
}