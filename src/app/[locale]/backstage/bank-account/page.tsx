"use client";

import { useId, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { ChevronDown, Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import { bsGet, bsPut } from "@/lib/backstage-session";
import { BANKS, digitsOnly, isAccountNumber, type BankAccount } from "@/lib/backstage-finance";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import { AsyncContent } from "@/components/states/async-states";
import { FinanceTitle, LineField, blueButton, lineBorder, lineInput } from "@/components/backstage/finance-ui";
import { cn } from "@/lib/utils";

const MAX_TEXT = 30;

/** Rekening pencairan EO (gaya Loket): kosong -> ilustrasi + "Masukkan Rekening" -> form; tersimpan -> informasi rekening. */
export default function BankAccountPage() {
  const t = useTranslations("Backstage.bank");
  const ready = useBackstageSession().ready;
  const account = useApiResource(ready ? "bs-bank-account" : null, () => bsGet<BankAccount | null>("/backstage/bank-account"));
  useBackstageUnauthorized(account.error);
  const [editing, setEditing] = useState(false);

  return (
    <div className="flex min-h-[calc(100dvh-9rem)] flex-col rounded-lg border border-border bg-background px-4 py-5 sm:px-8 sm:py-7">
      <FinanceTitle>{t("title")}</FinanceTitle>
      <div className="flex flex-1 flex-col pt-6">
        <AsyncContent resource={account} isEmpty={() => false}>
          {(acc) =>
            editing ? (
              <BankForm
                current={acc}
                onCancel={acc ? () => setEditing(false) : undefined}
                onSaved={(saved) => {
                  account.mutate(() => saved);
                  setEditing(false);
                }}
              />
            ) : acc ? (
              <BankSummary account={acc} onEdit={() => setEditing(true)} />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                <BankIllustration />
                <p className="mt-6 max-w-sm text-sm leading-6 text-foreground/70">{t("emptyBody")}</p>
                <button type="button" onClick={() => setEditing(true)} className={cn(blueButton, "mt-5")}>
                  {t("add")}
                </button>
              </div>
            )
          }
        </AsyncContent>
      </div>
    </div>
  );
}

/** Ilustrasi kartu bank bergaya garis sederhana. */
function BankIllustration() {
  return (
    <svg viewBox="0 0 160 120" className="h-auto w-36 sm:w-40" fill="none" aria-hidden>
      <rect x="22" y="30" width="116" height="74" rx="9" className="fill-info-subtle stroke-info" strokeWidth="2" />
      <rect x="22" y="44" width="116" height="13" className="fill-info/25" />
      <rect x="34" y="68" width="22" height="16" rx="3" className="stroke-info" strokeWidth="2" />
      <path d="M66 72h38M66 80h24" className="stroke-info/60" strokeWidth="2" strokeLinecap="round" />
      <path d="M80 6 104 18H56L80 6Z" className="fill-background stroke-muted-foreground" strokeWidth="2" strokeLinejoin="round" />
      <path d="M62 18v10M74 18v10M86 18v10M98 18v10" className="stroke-muted-foreground" strokeWidth="2" strokeLinecap="round" />
      <circle cx="124" cy="92" r="4" className="fill-info/40" />
      <circle cx="117" cy="92" r="4" className="fill-info/70" />
    </svg>
  );
}

function BankSummary({ account, onEdit }: { account: BankAccount; onEdit: () => void }) {
  const t = useTranslations("Backstage.bank");
  const rows: [string, string][] = [
    [t("bank"), account.bank_name],
    [t("holder"), account.account_holder],
    [t("number"), `•••• •••• ${account.account_number_last4}`],
    [t("branch"), account.branch],
    [t("city"), account.city],
  ];
  return (
    <div className="max-w-xl">
      <dl className="grid gap-5">
        {rows.map(([label, value]) => (
          <div key={label} className="border-b border-border pb-2">
            <dt className="text-sm font-medium text-foreground/80">{label}</dt>
            <dd className="mt-1 break-words text-sm text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 flex justify-end">
        <button type="button" onClick={onEdit} className={cn(blueButton, "w-full sm:w-auto")}>
          {t("edit")}
        </button>
      </div>
    </div>
  );
}

type Errors = Partial<Record<"bank" | "holder" | "number" | "branch" | "city", string>>;

function BankForm({ current, onCancel, onSaved }: { current: BankAccount | null; onCancel?: () => void; onSaved: (a: BankAccount) => void }) {
  const t = useTranslations("Backstage.bank");
  const backstageError = useAdminError();
  const uid = useId();
  const [bank, setBank] = useState(current?.bank_name ?? "");
  const [holder, setHolder] = useState(current?.account_holder ?? "");
  const [number, setNumber] = useState("");
  const [branch, setBranch] = useState(current?.branch ?? "");
  const [city, setCity] = useState((current?.city ?? "").slice(0, MAX_TEXT));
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
  const describedBy = (k: keyof Errors, hasHelper = false) => (errors[k] ? `${id(k)}-error` : hasHelper ? `${id(k)}-help` : undefined);

  return (
    <form onSubmit={save} noValidate className="grid max-w-xl gap-7">
      <LineField id={id("bank")} label={t("bank")} required error={errors.bank}>
        <div className="relative">
          <select
            id={id("bank")}
            value={bank}
            onChange={(e) => setBank(e.target.value)}
            aria-invalid={!!errors.bank}
            aria-describedby={describedBy("bank")}
            className={cn(
              lineInput,
              "cursor-pointer appearance-none pr-7",
              !bank && "text-muted-foreground/70",
              lineBorder(errors.bank)
            )}
          >
            <option value="" disabled>
              {t("bankPlaceholder")}
            </option>
            {BANKS.map((b) => (
              <option key={b} value={b} className="text-foreground">
                {b}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-0.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        </div>
      </LineField>

      <LineField id={id("holder")} label={t("holder")} required error={errors.holder}>
        <input
          id={id("holder")}
          value={holder}
          onChange={(e) => setHolder(e.target.value)}
          maxLength={100}
          autoComplete="name"
          aria-invalid={!!errors.holder}
          aria-describedby={describedBy("holder")}
          className={cn(lineInput, lineBorder(errors.holder))}
        />
      </LineField>

      <LineField
        id={id("number")}
        label={t("number")}
        required={!current}
        error={errors.number}
        helper={current ? t("numberKeep", { last4: current.account_number_last4 }) : undefined}
      >
        <input
          id={id("number")}
          value={number}
          onChange={(e) => setNumber(e.target.value.replace(/[^\d\s-]/g, "").slice(0, 26))}
          inputMode="numeric"
          autoComplete="off"
          placeholder={current ? `•••• ${current.account_number_last4}` : undefined}
          aria-invalid={!!errors.number}
          aria-describedby={describedBy("number", !!current)}
          className={cn(lineInput, "tracking-wide", lineBorder(errors.number))}
        />
      </LineField>

      <LineField id={id("branch")} label={t("branch")} required error={errors.branch} helper={t("branchHelp")} counter={`${branch.length}/${MAX_TEXT}`}>
        <input
          id={id("branch")}
          value={branch}
          onChange={(e) => setBranch(e.target.value.slice(0, MAX_TEXT))}
          maxLength={MAX_TEXT}
          aria-invalid={!!errors.branch}
          aria-describedby={describedBy("branch", true)}
          className={cn(lineInput, lineBorder(errors.branch))}
        />
      </LineField>

      <LineField id={id("city")} label={t("city")} required error={errors.city} helper={t("cityHelp")} counter={`${city.length}/${MAX_TEXT}`}>
        <input
          id={id("city")}
          value={city}
          onChange={(e) => setCity(e.target.value.slice(0, MAX_TEXT))}
          maxLength={MAX_TEXT}
          aria-invalid={!!errors.city}
          aria-describedby={describedBy("city", true)}
          className={cn(lineInput, lineBorder(errors.city))}
        />
      </LineField>

      {formError && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-md px-5 py-2.5 text-sm font-semibold text-foreground/70 transition hover:bg-muted disabled:opacity-50"
          >
            {t("cancel")}
          </button>
        )}
        <button type="submit" disabled={saving} className={cn(blueButton, "w-full sm:w-auto")}>
          {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {saving ? t("saving") : t("save")}
        </button>
      </div>
    </form>
  );
}
