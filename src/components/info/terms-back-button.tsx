"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "@/i18n/navigation";

/** Kembali ke halaman sebelumnya; bila dibuka langsung (tanpa riwayat), ke beranda. */
export function TermsBackButton({ label }: { label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      className="-ml-2 grid h-10 w-10 shrink-0 place-items-center rounded-full text-foreground transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
    >
      <ArrowLeft className="h-7 w-7" strokeWidth={2.2} />
    </button>
  );
}
