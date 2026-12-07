"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, apiGet, apiPost, getAuthToken } from "@/lib/api";
import type { SeatHold, SeatRef, SeatStatusAllResponse, SeatStatusResponse } from "@/lib/venue/api";
import { seatId } from "@/lib/venue/seat-pick";

/** Status kursi diperbarui berkala selama section terbuka, dan saat tab kembali aktif. */
const POLL_MS = 15_000;

/**
 * Status kursi satu section (hanya yang tidak tersedia). Ringan: satu request kecil per section,
 * dipoll hanya saat section itu sedang dibuka.
 */
export function useSeatStatus(concertId: string, section: string | null) {
  const [data, setData] = useState<SeatStatusResponse | null>(null);
  const [error, setError] = useState<unknown>(undefined);
  const [nonce, setNonce] = useState(0);
  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (!section) return;
    let alive = true;
    const load = () =>
      apiGet<SeatStatusResponse>(
        `/concerts/${concertId}/seats?section=${encodeURIComponent(section)}`,
      ).then(
        (r) => {
          if (!alive) return;
          setData(r);
          setError(undefined);
        },
        (e) => alive && setError(e),
      );
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [concertId, section, nonce]);

  const current = data && data.section === section ? data : null;
  const sold = useMemo(
    () => new Set((current?.sold ?? []).map(([r, s]) => seatId(r, s))),
    [current],
  );
  const held = useMemo(
    () => new Set((current?.held ?? []).map(([r, s]) => seatId(r, s))),
    [current],
  );
  return { sold, held, loaded: !!current, error, refresh };
}

/** Kursi tidak tersedia per section: "row-seat" -> sold/held. */
export type SeatBook = Map<string, { sold: Set<string>; held: Set<string> }>;

/**
 * Status kursi SEMUA section kursi bernomor (satu request, dipoll seperti status per section) untuk tampilan stadion.
 * `enabled` false (event tanpa kategori kursi) = tidak ada request.
 */
export function useAllSeatStatus(concertId: string, enabled: boolean) {
  const [data, setData] = useState<SeatStatusAllResponse | null>(null);
  const [nonce, setNonce] = useState(0);
  const refresh = useCallback(() => setNonce((n) => n + 1), []);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = () =>
      apiGet<SeatStatusAllResponse>(`/concerts/${concertId}/seats/status`).then(
        (r) => alive && setData(r),
        () => undefined, // peta tetap jalan; status per section (saat section dibuka) menampilkan error-nya
      );
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [concertId, enabled, nonce]);
  const book = useMemo<SeatBook>(() => {
    const out: SeatBook = new Map();
    const at = (k: string) => {
      let v = out.get(k);
      if (!v) out.set(k, (v = { sold: new Set(), held: new Set() }));
      return v;
    };
    for (const [k, r, s] of data?.sold ?? []) at(k).sold.add(seatId(r, s));
    for (const [k, r, s] of data?.held ?? []) at(k).held.add(seatId(r, s));
    return out;
  }, [data]);
  return { book, refresh };
}

/**
 * Hold kursi milik pelanggan. Setiap perubahan pilihan mengirim seluruh daftar kursi (mengganti hold lama);
 * server menolak kursi yang sudah diambil orang lain (SEAT_TAKEN) dan tidak ada yang berubah.
 */
export function useSeatHold(concertId: string) {
  const [hold, setHold] = useState<SeatHold | null>(null);
  const [pending, setPending] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    if (!getAuthToken()) return;
    let alive = true;
    apiGet<SeatHold>(`/concerts/${concertId}/seats/hold`).then(
      (h) => alive && setHold(h),
      () => undefined, // tanpa hold tersimpan = mulai kosong; error lain muncul saat menahan kursi
    );
    return () => {
      alive = false;
    };
  }, [concertId]);

  /** Ganti hold dengan `seats`. Melempar ApiError (mis. SEAT_TAKEN) supaya pemanggil bisa menampilkannya. */
  const setSeats = useCallback(
    async (seats: SeatRef[]) => {
      const mine = ++seq.current;
      setPending(true);
      try {
        const next = await apiPost<SeatHold>(`/concerts/${concertId}/seats/hold`, {
          seats,
        });
        if (mine === seq.current) setHold(next);
        return next;
      } finally {
        if (mine === seq.current) setPending(false);
      }
    },
    [concertId],
  );

  const expired = useCallback(() => setHold((h) => (h ? { ...h, seats: [], expires_at: null } : h)), []);
  return { hold, setSeats, pending, expired };
}

export const isSeatTaken = (e: unknown) =>
  e instanceof ApiError && (e.code === "SEAT_TAKEN" || e.status === 404);
