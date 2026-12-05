"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Building2, ChevronDown, Download, FileText, Info, Loader2, Lock, Send, ShieldAlert, Upload, UserRound, X } from "lucide-react";
import { ApiError } from "@/lib/api";
import { Link } from "@/i18n/navigation";
import { bsDownload, bsGet, bsUpload } from "@/lib/backstage-session";
import {
  DOC_ACCEPT,
  checkDocFile,
  digitsOnly,
  formatBytes,
  isKtp,
  isNib,
  isNpwp,
  maskTail,
  type DocKind,
  type EntityType,
  type LegalDocument,
  type LegalInfo,
} from "@/lib/backstage-finance";
import { formatWib } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import { AsyncContent } from "@/components/states/async-states";
import { AdminPageHeader, btn } from "@/components/admin/admin-ui";
import { Field, FinanceCard, GradientIcon, LegalStatusBadge, fieldInput } from "@/components/backstage/finance-ui";
import { cn } from "@/lib/utils";

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

/**
 * Informasi Legal EO. Status dari backend: unverified / pending / verified / needs_revision.
 * Form (Individu / Badan Hukum, accordion) hanya bisa diisi saat belum pernah dikirim atau "Perlu Perbaikan";
 * setelah dikirim status = Menunggu Verifikasi dan data terkunci (perubahan lewat tim Wavy).
 */
export default function LegalPage() {
  const t = useTranslations("Backstage.legal");
  const ready = useBackstageSession().ready;
  const legal = useApiResource(ready ? "bs-legal" : null, () => bsGet<LegalInfo>("/backstage/legal"));
  useBackstageUnauthorized(legal.error);

  return (
    <>
      <AdminPageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={legal.data && <LegalStatusBadge status={legal.data.status} className="px-3.5 py-1.5 text-sm" />}
      />
      <AsyncContent resource={legal} isEmpty={() => false}>
        {(info) =>
          info.status === "pending" || info.status === "verified" ? (
            <LockedView info={info} />
          ) : (
            <LegalForm info={info} onSubmitted={(next) => legal.mutate(() => next)} />
          )
        }
      </AsyncContent>
    </>
  );
}

function ContactLink() {
  const t = useTranslations("Backstage.legal");
  const cls = "font-semibold text-info underline-offset-2 hover:underline";
  return SUPPORT_EMAIL ? (
    <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t("contactSubject"))}`} className={cls}>
      {t("contact")}
    </a>
  ) : (
    <Link href="/about" className={cls}>
      {t("contact")}
    </Link>
  );
}

/* ───────────── Terkunci (Menunggu Verifikasi / Terverifikasi) ───────────── */

function LockedView({ info }: { info: LegalInfo }) {
  const t = useTranslations("Backstage.legal");
  const locale = useLocale();
  const f = info.fields!;
  const individual = info.entity_type === "individual";
  const rows: [string, string][] = individual
    ? [
        [t("ktp.number"), maskTail(f.ktp_number)],
        [t("ktp.name"), f.ktp_name ?? "—"],
        [t("npwp.number"), maskTail(f.npwp_number)],
        [t("npwp.name"), f.npwp_name ?? "—"],
      ]
    : [
        [t("npwp.number"), maskTail(f.npwp_number)],
        [t("npwp.name"), f.npwp_name ?? "—"],
        [t("deed.number"), f.deed_number ?? "—"],
        [t("deed.name"), f.deed_name ?? "—"],
        [t("nib.number"), maskTail(f.nib_number)],
      ];

  return (
    <div className="grid max-w-4xl gap-4">
      <FinanceCard>
        <div className="flex items-center gap-4">
          <GradientIcon>{individual ? <UserRound className="size-5" /> : <Building2 className="size-5" />}</GradientIcon>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
              {individual ? t("individual.title") : t("company.title")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("submittedAt", { date: formatWib(info.submitted_at, locale) })}
              {info.reviewed_at && ` · ${t("reviewedAt", { date: formatWib(info.reviewed_at, locale) })}`}
            </p>
          </div>
        </div>
        <p className="mt-4 rounded-xl bg-info-subtle px-3 py-2.5 text-sm leading-6 text-foreground/80">
          {info.status === "pending" ? t("pendingBody") : t("verifiedBody")}
        </p>
        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="rounded-xl border border-border bg-surface px-4 py-3">
              <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 break-words font-mono text-sm font-semibold text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
        <h3 className="mt-6 text-sm font-semibold text-foreground">{t("documents")}</h3>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {info.documents.map((d) => (
            <StoredDocRow key={d.kind} doc={d} />
          ))}
        </ul>
      </FinanceCard>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          {t("lockedInfo")} <ContactLink />.
        </span>
      </p>
    </div>
  );
}

function StoredDocRow({ doc, action }: { doc: LegalDocument; action?: ReactNode }) {
  const t = useTranslations("Backstage.legal");
  const backstageError = useAdminError();
  const [busy, setBusy] = useState(false);
  async function download() {
    setBusy(true);
    try {
      await bsDownload(`/backstage/legal/documents/${doc.kind}`, doc.file_name);
    } catch (err) {
      toast.error(backstageError(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <li className="flex items-center gap-3 rounded-xl border border-border bg-background px-3 py-2.5">
      <FileText className="size-5 shrink-0 text-info" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-muted-foreground">{t(`docLabel.${doc.kind}`)}</span>
        <span className="block truncate text-sm text-foreground">{doc.file_name}</span>
      </span>
      <span className="shrink-0 font-mono text-xs text-muted-foreground">{formatBytes(doc.size_bytes)}</span>
      {action}
      <button type="button" onClick={download} disabled={busy} aria-label={t("download", { name: doc.file_name })} className={btn.ghost}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
      </button>
    </li>
  );
}

/* ───────────── Form (Belum Terverifikasi / Perlu Perbaikan) ───────────── */

type Values = {
  ktp_number: string;
  ktp_name: string;
  ktp_address: string;
  npwp_number: string;
  npwp_name: string;
  npwp_address: string;
  deed_number: string;
  deed_name: string;
  deed_address: string;
  nib_number: string;
};
type FieldKey = keyof Values | `${DocKind}_file` | "declaration";
type Errors = Partial<Record<FieldKey, string>>;

const KIND_FIELDS: Record<EntityType, (keyof Values)[]> = {
  individual: ["ktp_number", "ktp_name", "ktp_address", "npwp_number", "npwp_name", "npwp_address"],
  company: ["npwp_number", "npwp_name", "npwp_address", "deed_number", "deed_name", "deed_address", "nib_number"],
};

function LegalForm({ info, onSubmitted }: { info: LegalInfo; onSubmitted: (next: LegalInfo) => void }) {
  const t = useTranslations("Backstage.legal");
  const backstageError = useAdminError();
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const f = info.fields;
  const [entity, setEntity] = useState<EntityType>(info.entity_type ?? "individual");
  const [values, setValues] = useState<Values>({
    ktp_number: f?.ktp_number ?? "",
    ktp_name: f?.ktp_name ?? "",
    ktp_address: f?.ktp_address ?? "",
    npwp_number: f?.npwp_number ?? "",
    npwp_name: f?.npwp_name ?? "",
    npwp_address: f?.npwp_address ?? "",
    deed_number: f?.deed_number ?? "",
    deed_name: f?.deed_name ?? "",
    deed_address: f?.deed_address ?? "",
    nib_number: f?.nib_number ?? "",
  });
  const [files, setFiles] = useState<Partial<Record<DocKind, File>>>({});
  const [declared, setDeclared] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // dokumen tersimpan dari pengajuan sebelumnya hanya berlaku untuk jenis entitas yang sama
  const stored = (kind: DocKind) => (info.entity_type === entity ? info.documents.find((d) => d.kind === kind) : undefined);
  const has = (kind: DocKind) => !!files[kind] || !!stored(kind);
  const set = (k: keyof Values) => (v: string) => setValues((s) => ({ ...s, [k]: v }));

  function validate(): Errors {
    const e: Errors = {};
    const v = values;
    const req = (k: keyof Values) => {
      if (!v[k].trim()) e[k] = t("errRequired");
    };
    if (entity === "individual") {
      if (!isKtp(v.ktp_number)) e.ktp_number = t("errKtp");
      req("ktp_name");
      req("ktp_address");
      if (!has("ktp")) e.ktp_file = t("errFile");
      const npwpUsed = !!(v.npwp_number.trim() || v.npwp_name.trim() || v.npwp_address.trim() || files.npwp);
      if (npwpUsed) {
        if (!isNpwp(v.npwp_number)) e.npwp_number = t("errNpwp");
        req("npwp_name");
        req("npwp_address");
        if (!has("npwp")) e.npwp_file = t("errFile");
      }
    } else {
      if (!isNpwp(v.npwp_number)) e.npwp_number = t("errNpwp");
      req("npwp_name");
      req("npwp_address");
      req("deed_number");
      req("deed_name");
      req("deed_address");
      if (!isNib(v.nib_number)) e.nib_number = t("errNib");
      for (const k of ["npwp", "deed", "nib"] as const) if (!has(k)) e[`${k}_file`] = t("errFile");
    }
    if (!declared) e.declaration = t("errDeclaration");
    return e;
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) {
      // fokus ke field pertama yang salah
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus());
      return;
    }
    const form = new FormData();
    form.set("entity_type", entity);
    form.set("declaration", "true");
    for (const k of KIND_FIELDS[entity]) {
      const val = values[k].trim();
      if (val) form.set(k, k.endsWith("_number") && k !== "deed_number" ? digitsOnly(val) : val);
    }
    const allowed: DocKind[] = entity === "individual" ? ["ktp", "npwp"] : ["npwp", "deed", "nib"];
    for (const k of allowed) if (files[k]) form.set(`${k}_file`, files[k]!);

    setSending(true);
    try {
      const next = await bsUpload<LegalInfo>("/backstage/legal", form);
      toast.success(t("sent"));
      onSubmitted(next);
      window.scrollTo({ top: 0 });
    } catch (err) {
      const field = err instanceof ApiError ? (err.details?.field as FieldKey | undefined) : undefined;
      if (err instanceof ApiError && err.code === "INVALID_FILE" && field) setErrors({ [field]: t("errFileInvalid") });
      else if (field && err instanceof ApiError && err.code === "VALIDATION_ERROR") setErrors({ [field]: backstageError(err) });
      else setFormError(backstageError(err));
    } finally {
      setSending(false);
    }
  }

  const id = (k: string) => `${uid}-${k}`;
  const text = (k: keyof Values, opts: { label: string; required?: boolean; helper?: string; max: number; numeric?: boolean; area?: boolean; className?: string }) => (
    <Field id={id(k)} label={opts.label} required={opts.required} helper={opts.helper} error={errors[k]} className={opts.className}>
      {opts.area ? (
        <textarea
          id={id(k)}
          rows={2}
          value={values[k]}
          maxLength={opts.max}
          onChange={(e) => set(k)(e.target.value)}
          aria-invalid={!!errors[k]}
          aria-describedby={errors[k] ? `${id(k)}-error` : opts.helper ? `${id(k)}-help` : undefined}
          className={cn(fieldInput, "resize-y", errors[k] ? "border-destructive" : "border-input")}
        />
      ) : (
        <input
          id={id(k)}
          value={values[k]}
          maxLength={opts.max}
          inputMode={opts.numeric ? "numeric" : undefined}
          placeholder={opts.numeric ? t(`placeholder.${k}`) : undefined}
          onChange={(e) => set(k)(opts.numeric ? e.target.value.replace(/[^\d\s.\-/]/g, "") : e.target.value)}
          aria-invalid={!!errors[k]}
          aria-describedby={errors[k] ? `${id(k)}-error` : opts.helper ? `${id(k)}-help` : undefined}
          className={cn(fieldInput, opts.numeric && "font-mono tracking-wide", errors[k] ? "border-destructive" : "border-input")}
        />
      )}
    </Field>
  );
  const drop = (kind: DocKind) => (
    <DocDrop
      id={id(`${kind}-file`)}
      kind={kind}
      file={files[kind]}
      stored={stored(kind)}
      error={errors[`${kind}_file`]}
      onPick={(file) => {
        setFiles((s) => ({ ...s, [kind]: file ?? undefined }));
        setErrors((s) => ({ ...s, [`${kind}_file`]: undefined }));
      }}
      onInvalid={(reason) => setErrors((s) => ({ ...s, [`${kind}_file`]: t(`fileErrors.${reason}`) }))}
    />
  );

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="grid max-w-5xl gap-4">
      {info.status === "needs_revision" && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/10 p-4">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-foreground">{t("revisionTitle")}</p>
            <p className="mt-0.5 break-words text-foreground/80">{info.review_note}</p>
          </div>
        </div>
      )}

      <p className="text-sm text-muted-foreground">{t("chooseType")}</p>

      <Accordion
        open={entity === "individual"}
        onOpen={() => setEntity("individual")}
        icon={<UserRound className="size-5" />}
        title={t("individual.title")}
        hint={t("individual.hint")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-sm font-semibold text-foreground">{t("upload.ktp")}</p>
            {drop("ktp")}
          </div>
          <div>
            <p className="mb-1.5 text-sm font-semibold text-foreground">{t("upload.npwp")}</p>
            {drop("npwp")}
          </div>
        </div>
        <SubHeading>{t("ktp.section")}</SubHeading>
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          {text("ktp_number", { label: t("ktp.number"), required: true, helper: t("ktp.help"), max: 24, numeric: true })}
          {text("ktp_name", { label: t("ktp.name"), required: true, max: 120 })}
          {text("ktp_address", { label: t("ktp.address"), required: true, max: 300, area: true, className: "sm:col-span-2" })}
        </div>
        <SubHeading optional={t("optional")}>{t("npwp.section")}</SubHeading>
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          {text("npwp_number", { label: t("npwp.number"), helper: t("npwp.help"), max: 24, numeric: true })}
          {text("npwp_name", { label: t("npwp.name"), max: 120 })}
          {text("npwp_address", { label: t("npwp.address"), max: 300, area: true, className: "sm:col-span-2" })}
        </div>
      </Accordion>

      <Accordion
        open={entity === "company"}
        onOpen={() => setEntity("company")}
        icon={<Building2 className="size-5" />}
        title={t("company.title")}
        hint={t("company.hint")}
      >
        <CompanyBlock n={1} title={t("npwp.section")} upload={drop("npwp")}>
          {text("npwp_number", { label: t("npwp.number"), required: true, helper: t("npwp.help"), max: 24, numeric: true })}
          {text("npwp_name", { label: t("npwp.name"), required: true, max: 120 })}
          {text("npwp_address", { label: t("npwp.address"), required: true, max: 300, area: true, className: "sm:col-span-2" })}
        </CompanyBlock>
        <CompanyBlock n={2} title={t("deed.section")} upload={drop("deed")}>
          {text("deed_number", { label: t("deed.number"), required: true, helper: t("deed.help"), max: 60 })}
          {text("deed_name", { label: t("deed.name"), required: true, max: 120 })}
          {text("deed_address", { label: t("deed.address"), required: true, max: 300, area: true, className: "sm:col-span-2" })}
        </CompanyBlock>
        <CompanyBlock n={3} title={t("nib.section")} upload={drop("nib")}>
          {text("nib_number", { label: t("nib.number"), required: true, helper: t("nib.help"), max: 20, numeric: true })}
        </CompanyBlock>
      </Accordion>

      <FinanceCard className="space-y-4">
        <p className="flex items-start gap-2 rounded-xl bg-info-subtle px-3 py-3 text-sm leading-6 text-foreground/80">
          <Info className="mt-1 size-4 shrink-0 text-info" aria-hidden />
          {t("notice")}
        </p>
        <div>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3 transition-colors hover:border-primary/40">
            <input
              type="checkbox"
              checked={declared}
              onChange={(e) => {
                setDeclared(e.target.checked);
                if (e.target.checked) setErrors((s) => ({ ...s, declaration: undefined }));
              }}
              aria-invalid={!!errors.declaration}
              className="mt-1 size-4 shrink-0 accent-[var(--primary)]"
            />
            <span className="text-sm leading-6 text-foreground">
              {t("declaration")}
              <span className="ml-0.5 text-primary" aria-hidden>
                *
              </span>
            </span>
          </label>
          {errors.declaration && <p className="mt-1.5 text-xs text-destructive">{errors.declaration}</p>}
        </div>
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {t("lockedInfo")} <ContactLink />.
          </span>
        </p>
        {formError && (
          <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {formError}
          </p>
        )}
        <div className="flex justify-end">
          <button type="submit" disabled={sending || !declared} className={cn(btn.primary, "w-full rounded-xl px-6 py-2.5 sm:w-auto")}>
            {sending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
            {sending ? t("sending") : t("submit")}
          </button>
        </div>
      </FinanceCard>
    </form>
  );
}

function SubHeading({ children, optional }: { children: ReactNode; optional?: string }) {
  return (
    <h3 className="mb-3 mt-6 flex items-center gap-2 border-t border-border pt-5 text-sm font-bold text-foreground">
      {children}
      {optional && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{optional}</span>}
    </h3>
  );
}

function CompanyBlock({ n, title, upload, children }: { n: number; title: string; upload: ReactNode; children: ReactNode }) {
  return (
    <div className="border-border py-5 first:pt-0 [&:not(:first-child)]:border-t">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
        <span className="flex size-6 items-center justify-center rounded-full bg-info-subtle text-xs font-bold text-info">{n}</span>
        {title}
      </h3>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div>{upload}</div>
        <div className="grid content-start gap-x-4 gap-y-5 sm:grid-cols-2">{children}</div>
      </div>
    </div>
  );
}

function Accordion({
  open,
  onOpen,
  icon,
  title,
  hint,
  children,
}: {
  open: boolean;
  onOpen: () => void;
  icon: ReactNode;
  title: string;
  hint: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={cn("overflow-hidden rounded-2xl border bg-background shadow-sm transition-colors", open ? "border-primary/40" : "border-border")}>
      <h2>
        <button
          type="button"
          onClick={onOpen}
          aria-expanded={open}
          aria-controls={id}
          className={cn("flex w-full items-center gap-3 p-4 text-left transition-colors sm:p-5", open ? "bg-primary/[0.04]" : "hover:bg-surface")}
        >
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors",
              open ? "bg-gradient-to-br from-primary to-primary-glow text-primary-foreground" : "bg-muted text-muted-foreground"
            )}
            aria-hidden
          >
            {icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-base font-bold text-foreground">{title}</span>
            <span className="block text-xs leading-5 text-muted-foreground">{hint}</span>
          </span>
          <span
            aria-hidden
            className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border-2", open ? "border-primary" : "border-input")}
          >
            {open && <span className="size-2.5 rounded-full bg-primary" />}
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      </h2>
      {open && (
        <div id={id} className="border-t border-border p-4 sm:p-6">
          {children}
        </div>
      )}
    </section>
  );
}

function DocDrop({
  id,
  kind,
  file,
  stored,
  error,
  onPick,
  onInvalid,
}: {
  id: string;
  kind: DocKind;
  file?: File;
  stored?: LegalDocument;
  error?: string;
  onPick: (file: File | null) => void;
  onInvalid: (reason: "type" | "size") => void;
}) {
  const t = useTranslations("Backstage.legal");
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  function take(list: FileList | null) {
    const f = list?.[0];
    if (!f) return;
    const bad = checkDocFile(f);
    if (bad) onInvalid(bad);
    else onPick(f);
  }

  return (
    <div>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={DOC_ACCEPT}
        className="sr-only"
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : `${id}-help`}
        onChange={(e) => {
          take(e.target.files);
          e.target.value = "";
        }}
      />
      {file ? (
        <div className="flex items-center gap-3 rounded-xl border border-success/30 bg-success/5 px-3 py-3">
          <FileText className="size-6 shrink-0 text-success" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-foreground">{file.name}</span>
            <span className="font-mono text-xs text-muted-foreground">{formatBytes(file.size)}</span>
          </span>
          <button type="button" onClick={() => onPick(null)} aria-label={t("removeFile", { name: file.name })} className={btn.ghost}>
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ) : (
        <label
          htmlFor={id}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            take(e.dataTransfer.files);
          }}
          className={cn(
            "flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors",
            error ? "border-destructive/60 bg-destructive/5" : over ? "border-info bg-info-subtle" : "border-input bg-surface hover:border-info/60 hover:bg-info-subtle/60"
          )}
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-background text-info shadow-sm" aria-hidden>
            {stored ? <FileText className="size-5" /> : <Upload className="size-5" />}
          </span>
          <span className="text-sm font-semibold text-foreground">{stored ? t("replace") : t(`upload.drop.${kind}`)}</span>
          <span className="text-xs text-muted-foreground">{t("upload.formats")}</span>
        </label>
      )}
      {stored && !file && (
        <p className="mt-1.5 truncate text-xs text-muted-foreground">{t("storedFile", { name: stored.file_name })}</p>
      )}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-destructive">
          {error}
        </p>
      ) : (
        <span id={`${id}-help`} className="sr-only">
          {t("upload.formats")}
        </span>
      )}
    </div>
  );
}
