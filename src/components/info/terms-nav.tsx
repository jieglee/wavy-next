"use client";

import { useEffect, useState } from "react";

export type TermsNavItem = { id: string; label: string };

/**
 * Navigasi bagian S&K (desktop, kolom kiri): tautan ke anchor tiap bagian, yang aktif mengikuti posisi scroll.
 * Bagian dianggap aktif saat judulnya sudah melewati ~sepertiga atas layar.
 */
/** `initial`: bagian paling atas di dokumen, aktif sebelum ada scroll (urutan menu bisa beda dari urutan dokumen). */
export function TermsNav({ items, initial, label }: { items: TermsNavItem[]; initial: string; label: string }) {
  const [active, setActive] = useState(initial);

  useEffect(() => {
    const update = () => {
      const line = window.innerHeight / 3;
      let current: string | undefined;
      let currentTop = -Infinity;
      for (const item of items) {
        const top = document.getElementById(item.id)?.getBoundingClientRect().top;
        if (top !== undefined && top <= line && top > currentTop) {
          current = item.id;
          currentTop = top;
        }
      }
      setActive(current ?? initial);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [items, initial]);

  return (
    <nav aria-label={label} className="sticky top-28">
      <ul className="space-y-6">
        {items.map((item) => {
          const on = item.id === active;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={on ? "location" : undefined}
                onClick={() => setActive(item.id)}
                className={`text-[25px] leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-info ${
                  on ? "font-bold text-foreground" : "font-medium text-muted-foreground hover:text-foreground"
                }`}
              >
                {item.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
