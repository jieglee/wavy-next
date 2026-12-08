"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { ChevronDown, Download, FileText, Loader2, Plus, X } from "lucide-react";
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
  type LegalStatus,
} from "@/lib/backstage-finance";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import { AsyncContent } from "@/components/states/async-states";
import { btn } from "@/components/admin/admin-ui";
import { FinanceTitle, LineField, blueButton, lineBorder, lineInput } from "@/components/backstage/finance-ui";
import { cn } from "@/lib/utils";

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

const STATUS_TEXT: Record<LegalStatus, string> = {
  unverified: "text-destructive",
  pending: "text-info",
  verified: "text-success",
  needs_revision: "text-warning",
};

/**
 * Informasi Legal EO (gaya Loket). Status dari backend: unverified / pending / verified / needs_revision.
 * Form (accordion Individu / Badan Hukum) hanya bisa diisi saat belum pernah dikirim atau "Perlu Perbaikan";
 * setelah dikirim status = Menunggu Verifikasi dan data terkunci (perubahan lewat tim Wavy).
 */
export default function LegalPage() {
  const t = useTranslations("Backstage.legal");
  const ready = useBackstageSession().ready;
  const legal = useApiResource(ready ? "bs-legal" : null, () => bsGet<LegalInfo>("/backstage/legal"));
  useBackstageUnauthorized(legal.error);

  return (
    <div className="rounded-lg border border-border bg-background px-4 py-5 sm:px-8 sm:py-7">
      <FinanceTitle>{t("title")}</FinanceTitle>
      <div className="pt-6">
        <AsyncContent resource={legal} isEmpty={() => false}>
          {(info) => (
            <>
              <p className="flex flex-wrap items-center gap-x-10 gap-y-1 text-sm font-semibold">
                <span className="text-foreground/80">{t("docType")}</span>
                <span className={STATUS_TEXT[info.status]}>{t(`status.${info.status}`)}</span>
              </p>
              {info.status === "pending" || info.status === "verified" ? (
                <LockedView info={info} />
              ) : (
                <LegalForm info={info} onSubmitted={(next) => legal.mutate(() => next)} />
              )}
            </>
          )}
        </AsyncContent>
      </div>
    </div>
  );
}

function LockedInfo() {
  const t = useTranslations("Backstage.legal");
  const cls = "font-semibold text-warning underline-offset-2 hover:underline";
  const label = `${t("contact")}.`;
  return (
    <p className="text-sm leading-6 text-foreground/70">
      {t("lockedInfo")}{" "}
      {SUPPORT_EMAIL ? (
        <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t("contactSubject"))}`} className={cls}>
          {label}
        </a>
      ) : (
        <Link href="/about" className={cls}>
          {label}
        </Link>
      )}
    </p>
  );
}

/** Ikon radio bulat; oranye saat dipilih. */
function RadioDot({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 transition-colors",
        checked ? "border-warning" : "border-input"
      )}
    >
      {checked && <span className="size-2 rounded-full bg-warning" />}
    </span>
  );
}

/* ───────────── Terkunci (Menunggu Verifikasi / Terverifikasi) ───────────── */

function LockedView({ info }: { info: LegalInfo }) {
  const t = useTranslations("Backstage.legal");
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
    <div className="mt-6">
      <div className="rounded-md border border-border">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
          <RadioDot checked />
          <span className="text-sm font-semibold text-foreground/80">{individual ? t("individual.title") : t("company.title")}</span>
        </div>
        <div className="px-4 py-5 sm:px-6">
          <dl className="grid gap-x-10 gap-y-5 md:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label} className="border-b border-border pb-2">
                <dt className="text-sm font-medium text-foreground/80">{label}</dt>
                <dd className="mt-1 break-words text-sm text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-6 grid gap-2 md:grid-cols-2 md:gap-x-10">
            {info.documents.map((d) => (
              <StoredDocRow key={d.kind} doc={d} />
            ))}
          </ul>
        </div>
      </div>
      <hr className="my-5 border-border" />
      <LockedInfo />
    </div>
  );
}

function StoredDocRow({ doc }: { doc: LegalDocument }) {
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
    <li className="flex items-center gap-3 rounded-md border border-border px-3 py-2.5">
      <FileText className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-muted-foreground">{t(`docLabel.${doc.kind}`)}</span>
        <span className="block truncate text-sm text-foreground">{doc.file_name}</span>
      </span>
      <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(doc.size_bytes)}</span>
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
  const initialEntity = info.entity_type ?? "individual";
  const [entity, setEntity] = useState<EntityType>(initialEntity);
  const [open, setOpen] = useState<Record<EntityType, boolean>>({ individual: initialEntity === "individual", company: initialEntity === "company" });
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
  const [showNib, setShowNib] = useState(!!f?.nib_number || info.documents.some((d) => d.kind === "nib"));
  const [declared, setDeclared] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // dokumen tersimpan dari pengajuan sebelumnya hanya berlaku untuk jenis entitas yang sama
  const stored = (kind: DocKind, scope: EntityType) => (info.entity_type === scope ? info.documents.find((d) => d.kind === kind) : undefined);
  const has = (kind: DocKind) => !!files[kind] || !!stored(kind, entity);
  const set = (k: keyof Values) => (v: string) => setValues((s) => ({ ...s, [k]: v }));

  function choose(next: EntityType) {
    setEntity(next);
    setOpen((s) => ({ ...s, [next]: true }));
    if (next !== entity) setErrors((s) => ({ declaration: s.declaration }));
  }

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

  function focusFirstError() {
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus());
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) {
      // pastikan field yang salah terlihat sebelum difokuskan
      setOpen((s) => ({ ...s, [entity]: true }));
      if (e.nib_number || e.nib_file) setShowNib(true);
      focusFirstError();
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
      if (field) {
        setOpen((s) => ({ ...s, [entity]: true }));
        if (field.startsWith("nib")) setShowNib(true);
        focusFirstError();
      }
    } finally {
      setSending(false);
    }
  }

  // Field NPWP dipakai di kedua accordion: id dibedakan per accordion, error hanya tampil di jenis yang dipilih.
  const id = (scope: EntityType, k: string) => `${uid}-${scope}-${k}`;
  const err = (scope: EntityType, k: FieldKey) => (scope === entity ? errors[k] : undefined);
  const text = (scope: EntityType, k: keyof Values, opts: { label: string; required?: boolean; helper?: string; placeholder?: string; max: number; numeric?: boolean; labelAside?: ReactNode }) => {
    const fid = id(scope, k);
    const e = err(scope, k);
    return (
      <LineField id={fid} label={opts.label} required={opts.required} helper={opts.helper} error={e} labelAside={opts.labelAside}>
        <input
          id={fid}
          value={values[k]}
          maxLength={opts.max}
          inputMode={opts.numeric ? "numeric" : undefined}
          placeholder={opts.placeholder}
          onChange={(ev) => set(k)(opts.numeric ? ev.target.value.replace(/[^\d\s.\-/]/g, "") : ev.target.value)}
          aria-invalid={!!e}
          aria-describedby={e ? `${fid}-error` : opts.helper ? `${fid}-help` : undefined}
          className={cn(lineInput, opts.numeric && "tracking-wide", lineBorder(e))}
        />
      </LineField>
    );
  };
  const drop = (scope: EntityType, kind: DocKind) => (
    <DocDrop
      id={id(scope, `${kind}-file`)}
      kind={kind}
      file={scope === entity ? files[kind] : undefined}
      stored={stored(kind, scope)}
      error={err(scope, `${kind}_file`)}
      onPick={(file) => {
        choose(scope);
        setFiles((s) => ({ ...s, [kind]: file ?? undefined }));
        setErrors((s) => ({ ...s, [`${kind}_file`]: undefined }));
      }}
      onInvalid={(reason) => {
        choose(scope);
        setErrors((s) => ({ ...s, [`${kind}_file`]: t(`fileErrors.${reason}`) }));
      }}
    />
  );
  const colLabel = (children: string) => <p className="text-sm font-semibold text-foreground/80">{children}</p>;

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="mt-6">
      {info.status === "needs_revision" && info.review_note && (
        <div role="alert" className="mb-5 rounded-md border border-warning/30 bg-warning/10 px-4 py-3 text-sm">
          <p className="font-semibold text-foreground">{t("revisionTitle")}</p>
          <p className="mt-0.5 break-words text-foreground/80">{info.review_note}</p>
        </div>
      )}

      <div role="radiogroup" aria-label={t("docType")} className="grid gap-4">
        <Accordion
          kind="individual"
          selected={entity === "individual"}
          open={open.individual}
          onSelect={() => choose("individual")}
          onToggle={() => setOpen((s) => ({ ...s, individual: !s.individual }))}
          title={t("individual.title")}
        >
          <div className="grid gap-7 md:grid-cols-2 md:gap-x-10">
            <div className="grid content-start gap-7">
              {drop("individual", "ktp")}
              {text("individual", "ktp_number", { label: t("ktp.number"), required: true, helper: t("ktp.help"), placeholder: t("placeholder.ktp_number"), max: 24, numeric: true })}
              {text("individual", "ktp_name", { label: t("ktp.name"), required: true, max: 120 })}
              {text("individual", "ktp_address", { label: t("ktp.address"), required: true, max: 300 })}
            </div>
            <div className="grid content-start gap-7">
              {drop("individual", "npwp")}
              {text("individual", "npwp_number", { label: t("npwp.number"), helper: t("npwp.help"), placeholder: t("placeholder.npwp_number"), max: 24, numeric: true })}
              {text("individual", "npwp_name", { label: t("npwp.name"), max: 120 })}
              {text("individual", "npwp_address", { label: t("npwp.address"), max: 300 })}
            </div>
          </div>
        </Accordion>

        <Accordion
          kind="company"
          selected={entity === "company"}
          open={open.company}
          onSelect={() => choose("company")}
          onToggle={() => setOpen((s) => ({ ...s, company: !s.company }))}
          title={t("company.title")}
        >
          <div className="grid gap-7 md:grid-cols-2 md:gap-x-10">
            <div className="grid content-start gap-7">
              <div className="grid gap-3">
                {colLabel(t("npwp.section"))}
                {drop("company", "npwp")}
              </div>
              {text("company", "npwp_number", { label: t("npwp.number"), helper: t("npwp.help"), placeholder: t("placeholder.npwp_number"), max: 24, numeric: true })}
              {text("company", "npwp_name", { label: t("npwp.name"), max: 120 })}
              {text("company", "npwp_address", { label: t("npwp.address"), max: 300 })}
              <div className="grid gap-4">
                <div className="flex items-center justify-between gap-3">
                  {colLabel(t("nib.number"))}
                  <button
                    type="button"
                    onClick={() => {
                      setShowNib((v) => !v);
                      choose("company");
                    }}
                    aria-expanded={showNib}
                    aria-controls={id("company", "nib")}
                    aria-label={showNib ? t("nib.hide") : t("nib.add")}
                    className="flex size-7 items-center justify-center rounded-full text-warning transition hover:bg-warning/10"
                  >
                    <Plus className={cn("size-5 transition-transform", showNib && "rotate-45")} aria-hidden />
                  </button>
                </div>
                {showNib && (
                  <div id={id("company", "nib")} className="grid gap-7">
                    {drop("company", "nib")}
                    <div>
                      <input
                        id={id("company", "nib_number")}
                        value={values.nib_number}
                        maxLength={20}
                        inputMode="numeric"
                        placeholder={t("placeholder.nib_number")}
                        aria-label={t("nib.number")}
                        onChange={(ev) => set("nib_number")(ev.target.value.replace(/[^\d\s.\-/]/g, ""))}
                        aria-invalid={!!err("company", "nib_number")}
                        aria-describedby={err("company", "nib_number") ? `${id("company", "nib_number")}-error` : undefined}
                        className={cn(lineInput, "tracking-wide", lineBorder(err("company", "nib_number")))}
                      />
                      {err("company", "nib_number") && (
                        <p id={`${id("company", "nib_number")}-error`} className="mt-1 text-xs text-destructive">
                          {err("company", "nib_number")}
                        </p>
                      )}
                    </div>
                  </div>
                )}
                {!showNib && (err("company", "nib_number") || err("company", "nib_file")) && (
                  <p className="text-xs text-destructive">{err("company", "nib_number") ?? err("company", "nib_file")}</p>
                )}
              </div>
            </div>
            <div className="grid content-start gap-7">
              <div className="grid gap-3">
                {colLabel(t("deed.section"))}
                {drop("company", "deed")}
              </div>
              {text("company", "deed_number", { label: t("deed.number"), helper: t("deed.help"), placeholder: t("placeholder.deed_number"), max: 60 })}
              {text("company", "deed_name", { label: t("deed.name"), max: 120 })}
              {text("company", "deed_address", { label: t("deed.address"), max: 300 })}
            </div>
          </div>
        </Accordion>
      </div>

      <p className="mt-6 text-sm leading-6 text-foreground/70">{t("notice")}</p>

      <div className="mt-4">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={declared}
            onChange={(e) => {
              setDeclared(e.target.checked);
              if (e.target.checked) setErrors((s) => ({ ...s, declaration: undefined }));
            }}
            aria-invalid={!!errors.declaration}
            className="mt-1 size-4 shrink-0 cursor-pointer accent-[var(--warning)]"
          />
          <span className="text-sm leading-6 text-foreground/80">{t("declaration")}</span>
        </label>
        {errors.declaration && <p className="mt-1.5 text-xs text-destructive">{errors.declaration}</p>}
      </div>

      <hr className="my-5 border-border" />

      <LockedInfo />

      {formError && (
        <p role="alert" className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      )}

      <div className="mt-6 flex justify-end">
        <button type="submit" disabled={sending || !declared} className={cn(blueButton, "w-full sm:w-auto")}>
          {sending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {sending ? t("sending") : t("submit")}
        </button>
      </div>
    </form>
  );
}

function Accordion({
  kind,
  selected,
  open,
  onSelect,
  onToggle,
  title,
  children,
}: {
  kind: EntityType;
  selected: boolean;
  open: boolean;
  onSelect: () => void;
  onToggle: () => void;
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  const t = useTranslations("Backstage.legal");
  return (
    <section className="rounded-md border border-border">
      <div className="flex items-center gap-2 pr-2">
        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-3.5">
          <input type="radio" name="entity_type" value={kind} checked={selected} onChange={onSelect} className="peer sr-only" />
          <RadioDot checked={selected} />
          <span className="text-sm font-semibold text-foreground/80 peer-focus-visible:underline">{title}</span>
        </label>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={id}
          aria-label={t(open ? "collapse" : "expand", { name: title })}
          className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted"
        >
          <ChevronDown className={cn("size-5 transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      </div>
      {open && (
        <div id={id} onFocusCapture={selected ? undefined : onSelect} className="border-t border-border px-4 py-5 sm:px-6 sm:py-6">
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
        <div className="flex min-h-36 items-center gap-3 rounded-md border border-border px-4 py-4">
          <FileText className="size-9 shrink-0 text-muted-foreground" strokeWidth={1.25} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-foreground">{file.name}</span>
            <span className="text-xs text-muted-foreground">{formatBytes(file.size)}</span>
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
            "flex min-h-36 cursor-pointer flex-col items-center justify-center gap-3 rounded-md border px-4 py-6 text-center transition-colors",
            error ? "border-destructive" : over ? "border-info bg-info-subtle" : "border-border hover:border-input hover:bg-surface"
          )}
        >
          <FileText className="size-10 text-muted-foreground" strokeWidth={1.25} aria-hidden />
          <span className="text-sm text-muted-foreground">{stored ? t("replace") : t(`upload.drop.${kind}`)}</span>
        </label>
      )}
      {stored && !file && <p className="mt-1.5 truncate text-xs text-muted-foreground">{t("storedFile", { name: stored.file_name })}</p>}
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
