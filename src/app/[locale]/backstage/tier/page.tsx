"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CircleCheck, Handshake, Megaphone, Percent } from "lucide-react";
import { bsGet } from "@/lib/backstage-session";
import { formatRupiah } from "@/lib/service-fee";
import { formatWib } from "@/lib/backoffice";
import { percent, type TierInfo, type TierKey, type TierTargets } from "@/lib/organizer-profile";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { AsyncContent } from "@/components/states/async-states";
import { FinanceTitle } from "@/components/backstage/finance-ui";
import { TierMedal, TierProgress } from "@/components/backstage/tier-ui";
import { cn } from "@/lib/utils";

/** Tier Saya (EO): tier berjalan, progres ke tier berikutnya, daftar tier, dan benefit tier saat ini. Data dari GET /backstage/tier. */
export default function TierPage() {
  const t = useTranslations("Backstage.tier");
  const ready = useBackstageSession().ready;
  const tier = useApiResource(ready ? "bs-tier" : null, () => bsGet<TierInfo>("/backstage/tier"));
  useBackstageUnauthorized(tier.error);

  return (
    <div className="rounded-lg border border-border bg-background px-4 py-5 sm:px-8 sm:py-7">
      <FinanceTitle>{t("title")}</FinanceTitle>
      <div className="pt-6">
        <AsyncContent resource={tier} isEmpty={() => false}>
          {(info) => (
            <div className="grid gap-10">
              <TierBanner info={info} />
              {info.next && <UpgradeSection info={info} />}
              <TierList info={info} />
              <Benefits tier={info.tier} fee={info.fee_percent} />
            </div>
          )}
        </AsyncContent>
      </div>
    </div>
  );
}

const fmtNumber = (n: number) => n.toLocaleString("id-ID");
const fmtFee = (n: number) => `${n}%`;

function useStatFormat() {
  const t = useTranslations("Backstage.tier");
  return {
    gmv: (n: number) => formatRupiah(n),
    events: (n: number) => t("eventsUnit", { count: fmtNumber(n) }),
    tickets: (n: number) => t("ticketsUnit", { count: fmtNumber(n) }),
  } satisfies Record<keyof TierTargets, (n: number) => string>;
}

/* ───────────── Banner tier saat ini ───────────── */

function TierBanner({ info }: { info: TierInfo }) {
  const t = useTranslations("Backstage.tier");
  const locale = useLocale();
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString(locale === "en" ? "en-GB" : "id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
  const progress = info.next ? info.next.overall : 1;

  return (
    <section className="overflow-hidden rounded-xl bg-gradient-to-r from-info via-info to-primary p-5 text-info-foreground shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="flex size-16 items-center justify-center rounded-full bg-background/95 shadow-sm">
            <TierMedal tier={info.tier} className="w-9" />
          </span>
          <div>
            <p className="text-sm text-info-foreground/80">{t("tierLabel")}</p>
            <p className="font-display text-2xl font-bold leading-tight sm:text-3xl">{t(`names.${info.tier}`)}</p>
          </div>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-xs text-info-foreground/80">{t("period")}</p>
          <p className="text-sm font-semibold">
            {day(info.period.start)} - {day(info.period.end)}
          </p>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <TierProgress value={progress} onDark className="h-2.5" />
        <span className="w-14 shrink-0 text-right text-sm font-bold">{percent(progress)}</span>
      </div>

      <div className="mt-6 grid gap-3 border-t border-info-foreground/25 pt-5 sm:grid-cols-3">
        <BannerBenefit icon={<Percent className="size-4" />} label={t("serviceFee")}>
          {fmtFee(info.fee_percent)}
        </BannerBenefit>
        <BannerBenefit icon={<Megaphone className="size-4" />} label={t("marketing")}>
          <CircleCheck className="size-4" aria-label={t("available")} />
        </BannerBenefit>
        <BannerBenefit icon={<Handshake className="size-4" />} label={t("partnership")}>
          <CircleCheck className="size-4" aria-label={t("available")} />
        </BannerBenefit>
      </div>
    </section>
  );
}

function BannerBenefit({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-background/20" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1 text-sm text-info-foreground/90">{label}</span>
      <span className="text-sm font-bold">{children}</span>
    </div>
  );
}

/* ───────────── Yuk, Upgrade + statistik ───────────── */

function UpgradeSection({ info }: { info: TierInfo }) {
  const t = useTranslations("Backstage.tier");
  const locale = useLocale();
  const fmt = useStatFormat();
  const next = info.next!;
  const nextName = t(`names.${next.tier}`);
  const stats: (keyof TierTargets)[] = ["events", "gmv", "tickets"];

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-foreground">{t("upgradeTitle", { tier: nextName })}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("upgradeBody")}</p>
        </div>
        <p className="text-xs text-muted-foreground">{t("updatedAt", { date: formatWib(info.updated_at, locale) })}</p>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {stats.map((k) => (
          <div key={k} className="rounded-lg border border-border bg-background p-4 shadow-sm">
            <p className="text-sm text-muted-foreground">{t(`stats.${k}`)}</p>
            <p className="mt-1 font-display text-xl font-bold text-foreground">{fmt[k](info.stats[k])}</p>
            <div className="mt-3 flex items-center gap-3">
              <TierProgress value={next.progress[k]} />
              <span className="w-12 shrink-0 text-right text-xs font-semibold text-foreground">{percent(next.progress[k])}</span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {next.remaining[k] > 0 ? t("remaining", { value: fmt[k](next.remaining[k]), tier: nextName }) : t("reached")}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ───────────── Tier Event Creator ───────────── */

const TIER_ACCENT: Record<TierKey, string> = {
  business: "border-t-warning",
  pro: "border-t-muted-foreground",
  elite: "border-t-highlight",
};

function TierList({ info }: { info: TierInfo }) {
  const t = useTranslations("Backstage.tier");
  const fmt = useStatFormat();
  const rows: (keyof TierTargets)[] = ["gmv", "events", "tickets"];

  return (
    <section>
      <h2 className="font-display text-lg font-bold text-foreground">{t("tiersTitle")}</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">{t("tiersBody")}</p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {info.tiers.map((tier) => {
          const current = tier.key === info.tier;
          return (
            <article
              key={tier.key}
              className={cn(
                "relative flex flex-col rounded-lg border border-t-4 bg-background shadow-sm",
                TIER_ACCENT[tier.key],
                current ? "border-x-info border-b-info ring-1 ring-info/30" : "border-x-border border-b-border"
              )}
            >
              {current && (
                <span className="absolute right-3 top-3 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-bold text-primary-foreground">
                  {t("youAreHere")}
                </span>
              )}
              <div className="p-4 sm:p-5">
                <TierMedal tier={tier.key} className="w-9" />
                <h3 className="mt-3 font-display text-lg font-bold text-foreground">{t(`names.${tier.key}`)}</h3>
                <p className="mt-1 min-h-10 text-sm leading-5 text-muted-foreground">{t(`desc.${tier.key}`)}</p>
                <div className="mt-4 flex items-center justify-between rounded-md bg-info-subtle px-3 py-2 text-sm">
                  <span className="text-foreground/80">{t("serviceFee")}</span>
                  <span className="font-bold text-info">{fmtFee(tier.fee_percent)}</span>
                </div>
                <dl className="mt-4 grid gap-2.5 text-sm">
                  {rows.map((k) => (
                    <div key={k} className="flex items-center justify-between gap-3 border-b border-dashed border-border pb-2 last:border-0">
                      <dt className="text-muted-foreground">{t(`stats.${k}`)}</dt>
                      <dd className="text-right font-semibold text-foreground">{tier.targets ? fmt[k](tier.targets[k]) : "-"}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <p className="mt-auto rounded-b-lg border-t border-border bg-surface px-4 py-3 text-center text-xs font-semibold text-foreground/80 sm:px-5">
                {t(`footer.${tier.key}`)}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ───────────── Benefit tier saat ini ───────────── */

function Benefits({ tier, fee }: { tier: TierKey; fee: number }) {
  const t = useTranslations("Backstage.tier");
  const items = [
    { icon: Percent, title: t("benefit.fee.title"), body: t("benefit.fee.body", { fee: fmtFee(fee) }) },
    { icon: Megaphone, title: t("benefit.marketing.title"), body: t("benefit.marketing.body") },
    { icon: Handshake, title: t("benefit.partnership.title"), body: t("benefit.partnership.body") },
  ];
  return (
    <section>
      <h2 className="font-display text-lg font-bold text-foreground">{t("benefitTitle", { tier: t(`names.${tier}`) })}</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {items.map(({ icon: Icon, title, body }) => (
          <div key={title} className="flex items-start gap-3 rounded-lg border border-border bg-background p-4 shadow-sm">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-info/15 to-primary/15 text-info" aria-hidden>
              <Icon className="size-5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-foreground">{title}</h3>
              <p className="mt-1 text-sm leading-5 text-muted-foreground">{body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
