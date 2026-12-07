"use client";

import { useId, type ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { glassCard, staggerChild } from "./account-ui";

// Komponen gaya System Settings / Apple ID untuk Profil & Pengaturan (DESIGN.md §2.6):
// grup inset (judul kecil di luar kartu, baris dipisah hairline), toggle macOS, segmented control.

export function InsetGroup({
  title,
  footer,
  action,
  children,
  className,
}: {
  title?: string;
  /** catatan kecil di bawah grup */
  footer?: ReactNode;
  /** di kanan judul (mis. status tersimpan) */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <motion.section variants={staggerChild} aria-labelledby={title ? id : undefined} className={className}>
      {(title || action) && (
        <div className="mb-2 flex min-h-5 items-end justify-between gap-3 px-1">
          {title && (
            <h2 id={id} className="text-[13px] font-semibold text-muted-foreground">
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      <div className={cn(glassCard, "divide-y divide-glass-border overflow-hidden")}>{children}</div>
      {footer && <div className="mt-2 px-1 text-xs leading-relaxed text-muted-foreground">{footer}</div>}
    </motion.section>
  );
}

/** Satu baris: label + keterangan di kiri, kontrol di kanan (turun ke bawah di HP kalau `stack`). */
export function InsetRow({
  label,
  hint,
  icon,
  children,
  stack = false,
  htmlFor,
}: {
  label: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
  /** kontrol lebar (segmented) pindah ke bawah label di layar sempit */
  stack?: boolean;
  htmlFor?: string;
}) {
  const Label = htmlFor ? "label" : "div";
  return (
    <div
      className={cn(
        "flex gap-3 px-4 py-3.5 sm:px-5",
        stack ? "flex-col sm:flex-row sm:items-center sm:justify-between" : "items-center justify-between"
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
            {icon}
          </span>
        )}
        <Label htmlFor={htmlFor} className="min-w-0">
          <span className="block text-[14px] font-medium text-foreground">{label}</span>
          {hint && <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{hint}</span>}
        </Label>
      </div>
      {children && <div className={cn("shrink-0", stack && "self-stretch sm:self-auto")}>{children}</div>}
    </div>
  );
}

/** Toggle macOS (role=switch). */
export function MacSwitch({
  checked,
  onChange,
  label,
  id,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  /** nama aksesibel bila tidak ada <label htmlFor> */
  label?: string;
  id?: string;
  disabled?: boolean;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-[26px] w-[44px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50",
        checked ? "bg-success" : "bg-muted-foreground/30"
      )}
    >
      <span
        aria-hidden
        className={cn(
          // kenop selalu terang seperti macOS (di tema gelap foreground = terang)
          "size-[22px] rounded-full bg-background shadow-sm shadow-foreground/25 transition-transform duration-200 motion-reduce:transition-none dark:bg-foreground dark:shadow-background/60",
          checked ? "translate-x-[18px]" : "translate-x-0"
        )}
      />
    </button>
  );
}

/** Segmented control (radiogroup). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  disabled,
  className,
}: {
  value: T;
  options: { value: T; label: string; icon?: ReactNode }[];
  onChange: (v: T) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("grid auto-cols-fr grid-flow-col rounded-[10px] bg-muted p-0.5", className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => !active && onChange(o.value)}
            className={cn(
              "flex h-8 min-w-0 items-center justify-center gap-1.5 rounded-[8px] px-3 text-[13px] font-medium transition-colors disabled:opacity-60",
              active ? "bg-background text-foreground shadow-sm shadow-foreground/10" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {o.icon}
            <span className="truncate">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
