"use client";

import { useId, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Landmark, Loader2, Pencil, Plus, ShieldCheck } from "lucide-react";
import { ApiError } from "@/lib/api";
import { bsGet, bsPut } from "@/lib/backstage-session";
import { BANKS, digitsOnly, isAccountNumber, type BankAccount } from "@/lib/backstage-finance";
import { formatWib } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import { AsyncContent } from "@/components/states/async-states";
import { AdminPageHeader, btn } from "@/components/admin/admin-ui";
import { Field, FinanceCard, GradientIcon, fieldInput } from "@/components/backstage/finance-ui";
import { cn } from "@/lib/utils";

/** Rekening pencairan EO: kosong -> "Masukkan Rekening" -> form; tersimpan -> ringkasan (nomor disamarkan) + Ubah. */
export default function BankAccountPage() {
  const t = useTranslations("Backstage.bank");
  const ready = useBackstageSession().ready;
  const account = useApiResource(ready ? "bs-bank-account" : null, () => bsGet<BankAccount | null>("/backstage/bank-account"));
  useBackstageUnauthorized(account.error);
  const [editing, setEditing] = useState(false);

  return (
    <>
      <AdminPageHeader title={t("title")} description={t("subtitle")} />
      <AsyncContent resource={account} isEmpty={() => false}>
        {(acc) =>
          editing ? (
            <BankForm
              current={acc}
              onCancel={() => setEditing(false)}
              onSaved={(saved) => {
                account.mutate(() => saved);
                setEditing(false);
              }}
            />
          ) : acc ? (
            <BankSummary account={acc} onEdit={() => setEditing(true)} />
          ) : (
            <FinanceCard className="max-w-3xl">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <GradientIcon>
                  <Landmark className="size-5" />
                </GradientIcon>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("emptyTitle")}</h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{t("emptyBody")}</p>
                </div>
                <button type="button" onClick={() => setEditing(true)} className={cn(btn.primary, "w-full rounded-xl px-5 py-2.5 sm:w-auto")}>
                  <Plus className="size-4" aria-hidden />
                  {t("add")}
                </button>
              </div>
            </FinanceCard>
          )
        }
      </AsyncContent>
    </>
  );
}

function BankSummary({ account, onEdit }: { account: BankAccount; onEdit: () => void }) {
  const t = useTranslations("Backstage.bank");
  const locale = useLocale();
  const rows: [string, string, boolean?][] = [
    [t("bank"), account.bank_name],
    [t("holder"), account.account_holder],
    [t("number"), `•••• •••• ${account.account_number_last4}`, true],
    [t("branch"), account.branch],
    [t("city"), account.city],
  ];
  return (
    <FinanceCard className="max-w-3xl">
      <div className="flex flex-wrap items-center gap-4">
        <GradientIcon>
          <Landmark className="size-5" />
        </GradientIcon>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("savedTitle")}</h2>
          <p className="text-xs text-muted-foreground">{t("updated", { date: formatWib(account.updated_at, locale) })}</p>
        </div>
        <button type="button" onClick={onEdit} className={cn(btn.outline, "rounded-xl")}>
          <Pencil className="size-4" aria-hidden />
          {t("edit")}
        </button>
      </div>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        {rows.map(([label, value, mono]) => (
          <div key={label} className="rounded-xl border border-border bg-surface px-4 py-3">
            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
            <dd className={cn("mt-0.5 break-words text-sm font-semibold text-foreground", mono && "font-mono tracking-wide")}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 flex items-start gap-2 rounded-xl bg-info-subtle px-3 py-2.5 text-xs leading-5 text-foreground/80">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
        {t("privacy")}
      </p>
    </FinanceCard>
  );
}

type Errors = Partial<Record<"bank" | "holder" | "number" | "branch" | "city", string>>;

function BankForm({ current, onCancel, onSaved }: { current: BankAccount | null; onCancel: () => void; onSaved: (a: BankAccount) => void }) {
  const t = useTranslations("Backstage.bank");
  const backstageError = useAdminError();
  const uid = useId();
  const [bank, setBank] = useState(current?.bank_name ?? "");
  const [holder, setHolder] = useState(current?.account_holder ?? "");
  const [number, setNumber] = useState("");
  const [branch, setBranch] = useState(current?.branch ?? "");
  const [city, setCity] = useState(current?.city ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function validate(): Errors {
    const e: Errors = {};
    if (!(BANKS as readonly string[]).includes(bank)) e.bank = t("errBank");
    if (holder.trim().length < 2) e.holder = t("errHolder");
    else if (!/^[\p{L}\p{M} .,'-]+$/u.test(holder.trim())) e.holder = t("errHolderChars");
    // saat mengubah, nomor boleh dikosongkan (nomor lama tetap dipakai)
    if (!(current && number.trim() === "") && !isAccountNumber(number)) e.number = t("errNumber");
    if (branch.trim().length < 2) e.branch = t("errRequired");
    if (city.trim().length < 2) e.city = t("errRequired");
    return e;
  }

  async function save(ev: FormEvent) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      const saved = await bsPut<BankAccount>("/backstage/bank-account", {
        bank_name: bank,
        account_holder: holder.trim(),
        account_number: digitsOnly(number),
        branch: branch.trim(),
        city: city.trim(),
      });
      toast.success(t("saved"));
      onSaved(saved);
    } catch (err) {
      const field = err instanceof ApiError ? (err.details?.field as string | undefined) : undefined;
      if (field === "account_number") setErrors({ number: t("errNumber") });
      else setFormError(backstageError(err));
    } finally {
      setSaving(false);
    }
  }

  const id = (k: string) => `${uid}-${k}`;
  const described = (k: keyof Errors) => (errors[k] ? `${id(k)}-error` : `${id(k)}-help`);

  return (
    <FinanceCard className="max-w-3xl">
      <div className="flex items-center gap-3">
        <GradientIcon className="size-10">
          <Landmark className="size-5" />
        </GradientIcon>
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{current ? t("editTitle") : t("formTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("formHint")}</p>
        </div>
      </div>

      <form onSubmit={save} noValidate className="mt-6 grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
        <Field id={id("bank")} label={t("bank")} required error={errors.bank}>
          <select
            id={id("bank")}
            value={bank}
            onChange={(e) => setBank(e.target.value)}
            aria-invalid={!!errors.bank}
            aria-describedby={errors.bank ? `${id("bank")}-error` : undefined}
            className={cn(fieldInput, "appearance-none bg-[length:16px] bg-[right_0.75rem_center] bg-no-repeat pr-9", errors.bank ? "border-destructive" : "border-input")}
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
            }}
          >
            <option value="" disabled>
              {t("bankPlaceholder")}
            </option>
            {BANKS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </Field>

        <Field id={id("holder")} label={t("holder")} required error={errors.holder}>
          <input
            id={id("holder")}
            value={holder}
            onChange={(e) => setHolder(e.target.value)}
            maxLength={100}
            autoComplete="name"
            placeholder={t("holderPlaceholder")}
            aria-invalid={!!errors.holder}
            aria-describedby={errors.holder ? `${id("holder")}-error` : undefined}
            className={cn(fieldInput, errors.holder ? "border-destructive" : "border-input")}
          />
        </Field>

        <Field
          id={id("number")}
          label={t("number")}
          required={!current}
          error={errors.number}
          helper={current ? t("numberKeep", { last4: current.account_number_last4 }) : t("numberHelp")}
          className="sm:col-span-2"
        >
          <input
            id={id("number")}
            value={number}
            onChange={(e) => setNumber(e.target.value.replace(/[^\d\s-]/g, "").slice(0, 26))}
            inputMode="numeric"
            autoComplete="off"
            placeholder={current ? `•••• ${current.account_number_last4}` : t("numberPlaceholder")}
            aria-invalid={!!errors.number}
            aria-describedby={described("number")}
            className={cn(fieldInput, "font-mono tracking-wide", errors.number ? "border-destructive" : "border-input")}
          />
        </Field>

        <Field
          id={id("branch")}
          label={t("branch")}
          required
          error={errors.branch}
          helper={t("branchHelp")}
          counter={`${branch.length}/30`}
        >
          <input
            id={id("branch")}
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            maxLength={30}
            placeholder={t("branchPlaceholder")}
            aria-invalid={!!errors.branch}
            aria-describedby={described("branch")}
            className={cn(fieldInput, errors.branch ? "border-destructive" : "border-input")}
          />
        </Field>

        <Field id={id("city")} label={t("city")} required error={errors.city} helper={t("cityHelp")}>
          <input
            id={id("city")}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            maxLength={60}
            placeholder={t("cityPlaceholder")}
            aria-invalid={!!errors.city}
            aria-describedby={described("city")}
            className={cn(fieldInput, errors.city ? "border-destructive" : "border-input")}
          />
        </Field>

        {formError && (
          <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive sm:col-span-2">
            {formError}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onCancel} disabled={saving} className={cn(btn.outline, "rounded-xl px-5 py-2.5")}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={saving} className={cn(btn.primary, "rounded-xl px-6 py-2.5")}>
            {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {saving ? t("saving") : t("save")}
          </button>
        </div>
      </form>
    </FinanceCard>
  );
}
