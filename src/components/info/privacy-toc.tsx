"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";

export type PrivacyTocItem = { id: string; label: string };

/** Bagian aktif = judul terakhir yang sudah melewati ~sepertiga atas layar (sama dengan daftar isi S&K). */
function useActiveSection(items: PrivacyTocItem[]) {
  const [active, setActive] = useState(items[0]?.id ?? "");
  useEffect(() => {
    const update = () => {
      const line = window.innerHeight / 3;
      let current = items[0]?.id ?? "";
      for (const item of items) {
        const top = document.getElementById(item.id)?.getBoundingClientRect().top;
        if (top !== undefined && top <= line) current = item.id;
      }
      // sudah mentok di bawah halaman: bagian terakhir dianggap aktif walau judulnya belum melewati garis
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        current = items.at(-1)?.id ?? current;
      }
      setActive(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [items]);
  return [active, setActive] as const;
}

/**
 * Daftar isi Kebijakan Privasi.
 * - Desktop (lg+): kolom kiri sticky, garis tipis vertikal; bagian aktif ditandai garis biru Wavy + teks lebih gelap.
 * - Mobile (< lg): accordion "Daftar Isi" di atas artikel; memilih bagian menutup accordion lalu scroll ke bagian itu.
 */
export function PrivacyToc({ items, label }: { items: PrivacyTocItem[]; label: string }) {
  const [active, setActive] = useActiveSection(items);
  const [open, setOpen] = useState(false);

  // accordion ditutup dulu (tinggi di atas artikel berubah), baru scroll ke bagian setelah tata letak stabil
  const jump = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setOpen(false);
    setActive(id);
    requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
      history.replaceState(null, "", `#${id}`);
    });
  };

  return (
    <>
      <nav aria-label={label} className="sticky top-24 hidden lg:block">
        <p className="mb-4 text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
        <ol className="border-l border-border">
          {items.map((item) => {
            const on = item.id === active;
            return (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  aria-current={on ? "location" : undefined}
                  onClick={() => setActive(item.id)}
                  className={`-ml-px block border-l-2 py-2 pl-4 text-sm leading-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-info ${
                    on
                      ? "border-info font-semibold text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item.label}
                </a>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="rounded-lg border border-border bg-background lg:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="privacy-toc-mobile"
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left text-sm font-bold text-foreground"
        >
          {label}
          <ChevronDown aria-hidden className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        {open && (
          <nav id="privacy-toc-mobile" aria-label={label} className="border-t border-border py-2">
            <ol>
              {items.map((item, i) => {
                const on = item.id === active;
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      aria-current={on ? "location" : undefined}
                      onClick={(e) => jump(e, item.id)}
                      className={`flex gap-3 border-l-2 px-4 py-2.5 text-sm leading-5 ${
                        on ? "border-info font-semibold text-foreground" : "border-transparent text-muted-foreground"
                      }`}
                    >
                      <span className="w-5 shrink-0 tabular-nums">{i + 1}.</span>
                      <span className="min-w-0">{item.label}</span>
                    </a>
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
      </div>
    </>
  );
}
