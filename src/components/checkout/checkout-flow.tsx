"use client";

import { MIDTRANS_ENABLED } from "@/lib/midtrans";
import {
  CHANNEL_TO_SIMULATED,
  PAYMENT_CHANNEL_GROUPS,
  availableChannels,
  isPaymentChannel,
  previewFees,
  usePaymentConfig,
  type PaymentChannel,
} from "@/lib/payment-config";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { motion } from "motion/react";
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe";
import { useSelectedLayoutSegment } from "next/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import { ChevronDown, ChevronLeft, ChevronUp, AlertTriangle, Info, RefreshCw, Trash2, Clock, Check, CircleCheck, MessageCircle, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { useFormatter, useTranslations } from "next-intl";
import { OrderErrorAlert, type OrderSubmitError } from "@/components/checkout/order-error-alert";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { WavyIcon } from "@/components/landing/wavy-icon";
import { LocaleToggle } from "@/components/i18n/locale-switcher";
import { ApiError, api, apiGet, apiPost, getAuthToken, getAuthUser } from "@/lib/api";
import { checkoutErrors, formFieldFromApi, messageKeyForApiField, type CheckoutInput } from "@/lib/checkout-schema";
import { useErrorMessage } from "@/lib/error-message";
import { formatIDR } from "@/lib/price";
import { cn } from "@/lib/utils";
import type { ConcertDetail, SalesStatus, TicketCategory } from "@/types/type";
import SalesBadge from "@/components/concerts/sales-badge";
import ConcertSeatmap from "@/components/concerts/concert-seatmap";
import { useSalesText } from "@/hooks/use-sales-text";
import { PosterFallback, useEventImage } from "@/components/concerts/event-poster";
import type { SeatRef } from "@/lib/venue/api";
import { secondsLeft } from "@/lib/venue/seat-pick";

const MAX_TICKETS = 4;
// "Muat ulang ketersediaan tiket": hitung mundur tetap 5 detik, hasil terbaru tampil setelahnya
const REFRESH_SECONDS = 5;
// Sesi pemesanan untuk kategori tanpa hold di server (kategori section). Kategori kursi bernomor memakai
// batas hold dari server (POST /concerts/:id/seats/hold). Satu sumber: `deadline` di bawah.
const BOOKING_SECONDS = 600;

type Holder = { fullName: string; idNumber: string };
type CheckoutProfile = { name: string; email: string; phone: string; id_number: string; birth_date: string | null; gender: string };
const emptyHolder: Holder = { fullName: "", idNumber: "" };

/** Nomor WhatsApp disimpan tanpa kode negara (input di samping prefix +62): 0812/62812/+62812 -> 812... */
const localPhone = (v: string) => v.replace(/\D/g, "").replace(/^(62|0)/, "");
/** Sesi pemesanan baru (dipanggil dari handler klik, bukan saat render). */
function newBookingWindow() {
  const start = Date.now();
  return { start, expiresAt: new Date(start + BOOKING_SECONDS * 1000).toISOString() };
}
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/**
 * Alur checkout satu event, dipasang di layout `concerts/[id]/checkout` supaya state (pilihan tiket, form, NIK)
 * bertahan saat berpindah antara Pilih Tiket (/checkout) dan Detail Pesanan (/checkout/details).
 * Yang perlu bertahan setelah refresh (pilihan, batas waktu pemesanan, data form tanpa NIK) ada di sessionStorage.
 */
export default function CheckoutFlow({ concertId: id }: { concertId: string }) {
  const router = useRouter();
  const view: "pick" | "details" = useSelectedLayoutSegment() === "details" ? "details" : "pick";
  const step = view === "details" ? 2 : 1;
  const pickHref = `/concerts/${id}/checkout`;
  const detailsHref = `/concerts/${id}/checkout/details`;
  const venueHref = `/concerts/${id}/venue`;
  const [concert, setConcert] = useState<ConcertDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [qtyMap, setQtyMap] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [dobDay, setDobDay] = useState("");
  const [dobMonth, setDobMonth] = useState("");
  const [dobYear, setDobYear] = useState("");
  const [gender, setGender] = useState<"" | "L" | "P">("");
  // Notifikasi WhatsApp (kartu hijau di ringkasan) -> wa_consent "Ya"/"Tidak"; default Ya seperti form sebelumnya
  const [waNotify, setWaNotify] = useState(true);
  const waConsent = waNotify ? ("Ya" as const) : ("Tidak" as const);
  // Paket Proteksi (opsional, biaya per tiket dari backend); tidak dicentang otomatis
  const [protection, setProtection] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreeData, setAgreeData] = useState(false);
  // pemegang tiket ke-n; tiket 1 = data pemesan (form pertama)
  const [holders, setHolders] = useState<Holder[]>([]);
  const [prefillError, setPrefillError] = useState<string | null>(null);
  const [prefilled, setPrefilled] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [orderError, setOrderError] = useState<OrderSubmitError | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [loadNonce, setLoadNonce] = useState(0);
  const [summaryOpen, setSummaryOpen] = useState(false);
  // section yang dipilih di peta venue (hanya info tampilan; order tetap per kategori)
  const [section, setSection] = useState<string | null>(null);
  // kategori kursi bernomor: kursi yang ditahan di peta (pemegang ke-n = kursi ke-n) + batas waktu hold
  const [seats, setSeats] = useState<SeatRef[] | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  // batas waktu pemesanan kategori section, dibuat sekali saat "Pesan sekarang" (ISO, ikut sessionStorage)
  const [bookingExpiresAt, setBookingExpiresAt] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentChannel | null>(null);
  // tempat tiket dipilih: peta venue (event berdenah, langsung ke Detail Pesanan) atau Pilih Tiket (/checkout).
  // Kembali / pilih ulang dari Detail Pesanan menuju tempat yang sama.
  const [origin, setOrigin] = useState<"venue" | "list" | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const [refreshLeft, setRefreshLeft] = useState(REFRESH_SECONDS);
  // kolom kiri punya scroll sendiri di desktop; ringkasan melayang ditutup saat klik di luar / Escape
  const scrollRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const t = useTranslations("Checkout");
  const tl = useTranslations("Checkout.layout");
  const tv = useTranslations("Venue.seat");
  const format = useFormatter();
  const sales = useSalesText();
  const paymentConfig = usePaymentConfig().data;
  const paymentMode = paymentConfig?.mode;
  const errorMessage = useErrorMessage();

  useEffect(() => {
    if (!getAuthToken()) {
      toast.error(t("loginFirst"));
      router.push("/auth/login");
      return;
    }
    (async () => {
      setLoading(true);
      setLoadError(null);
      let data: ConcertDetail;
      try {
        data = await apiGet<ConcertDetail>(`/concerts/${id}`);
      } catch (err: unknown) {
        setLoadError(err);
        setLoading(false);
        return;
      }
      setConcert(data);
      let restored = false;
      let wantDetails = false;
      try {
        const raw = sessionStorage.getItem(`wavy-checkout-${id}`);
        if (raw) {
          const s = JSON.parse(raw) as {
            qtyMap?: Record<string, number>;
            step?: number;
            form?: Record<string, string>;
            holderNames?: string[];
            sameAsBuyer?: boolean;
            section?: string;
            seats?: unknown;
            holdExpiresAt?: unknown;
            bookingExpiresAt?: unknown;
            payMethod?: unknown;
            origin?: unknown;
            protection?: unknown;
            waNotify?: unknown;
          };
          const cats = data.ticket_categories ?? [];
          // satu kategori per checkout: pulihkan kategori valid pertama saja
          const validQty: Record<number, number> = {};
          let total = 0;
          for (const c of cats) {
            const q = Number(s.qtyMap?.[c.id] ?? 0);
            if (q > 0) {
              const v = Math.min(q, MAX_TICKETS, c.remaining ?? MAX_TICKETS);
              if (v > 0) { validQty[c.id] = v; total += v; break; }
            }
          }
          if (total > 0 && total <= MAX_TICKETS) {
            restored = true;
            setQtyMap(validQty);
            // peta venue (handOffToCheckout) & Detail Pesanan menyimpan step 2
            wantDetails = s.step === 2 || s.step === 3;
            if (typeof s.section === "string" && /^[A-Za-z0-9-]{1,20}$/.test(s.section)) setSection(s.section);
            const storedSeats = Array.isArray(s.seats)
              ? (s.seats as SeatRef[]).filter(
                  (x) => x && typeof x.section === "string" && Number.isInteger(x.row) && Number.isInteger(x.seat),
                )
              : [];
            const hasSeats = storedSeats.length > 0 && storedSeats.length === total && typeof s.holdExpiresAt === "string";
            if (hasSeats) {
              setSeats(storedSeats);
              setHoldExpiresAt(s.holdExpiresAt as string);
            }
            // batas waktu pemesanan tidak dibuat ulang: refresh / kembali melanjutkan sisa waktu yang sama
            const storedBooking = typeof s.bookingExpiresAt === "string" && !Number.isNaN(Date.parse(s.bookingExpiresAt)) ? s.bookingExpiresAt : null;
            if (!hasSeats && storedBooking) {
              setBookingExpiresAt(storedBooking);
            } else if (!hasSeats && (view === "details" || wantDetails)) {
              // masuk Detail Pesanan tanpa sesi (dari peta venue / tautan langsung): mulai sesi sekali di sini
              setBookingExpiresAt(new Date(Date.now() + BOOKING_SECONDS * 1000).toISOString());
            }
            if (isPaymentChannel(s.payMethod)) setPayMethod(s.payMethod);
            if (s.origin === "venue" || s.origin === "list") setOrigin(s.origin);
            if (typeof s.protection === "boolean") setProtection(s.protection);
            if (typeof s.waNotify === "boolean") setWaNotify(s.waNotify);
            // NIK tidak pernah disimpan di sessionStorage (privasi), jadi diisi ulang setelah muat ulang
            const f = s.form ?? {};
            if (f.fullName) setFullName(f.fullName);
            if (f.email) setEmail(f.email);
            if (f.phone) setPhone(localPhone(f.phone));
            if (Array.isArray(s.holderNames)) setHolders(s.holderNames.map((n) => ({ fullName: String(n ?? ""), idNumber: "" })));
            if (f.dobDay) setDobDay(f.dobDay);
            if (f.dobMonth) setDobMonth(f.dobMonth);
            if (f.dobYear) setDobYear(f.dobYear);
            if (f.gender === "L" || f.gender === "P") setGender(f.gender);
          }
        }
      } catch { /* abaikan storage rusak */ }
      setNow(Date.now());
      setLoading(false);
      // Detail Pesanan tanpa tiket terpilih -> tempat memilih tiket (event berdenah: peta venue, selain itu Pilih Tiket);
      // sesi lama dari peta venue yang masih mendarat di /checkout (step 2) -> Detail Pesanan
      if (view === "details" && !restored) router.replace(data.venue_template ? venueHref : pickHref);
      else if (view === "pick" && restored && wantDetails) router.replace(detailsHref);
    })();
    // t stabil per locale; view hanya dibaca saat pertama dimuat (berpindah halaman tidak memuat ulang)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, router, loadNonce]);

  // tempat memilih tiket untuk tombol Kembali / pilih ulang di Detail Pesanan (lihat `origin`)
  const selectHref = origin === "venue" && concert?.venue_template ? venueHref : pickHref;

  // ===== Satu sumber hitung mundur: hold kursi dari server, atau sesi pemesanan kategori section =====
  const deadline = seats ? holdExpiresAt : bookingExpiresAt;
  useEffect(() => {
    if (!deadline) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  const timeLeft = deadline ? secondsLeft(deadline, now) : 0;
  const bookingActive = !!deadline && timeLeft > 0;
  const holdOver = !!seats && !!holdExpiresAt && timeLeft <= 0;
  const bookingOver = !seats && !!bookingExpiresAt && timeLeft <= 0;

  // Waktu habis (00:00): modal "Waktu pemesanan kamu telah habis"; tombol bayar terkunci (payDisabled + handlePesan).
  // Hold kursi dilepas di server saat itu juga (DELETE, idempoten); pilihan dibersihkan saat tombol modal ditekan.
  const timeUp = holdOver || bookingOver;
  useEffect(() => {
    if (!holdOver) return;
    void api(`/concerts/${id}/seats/hold`, { method: "DELETE" }).catch(() => { /* hold sudah habis di server */ });
  }, [holdOver, id]);

  function restartAfterTimeUp() {
    const fromSeats = !!seats;
    setSeats(null);
    setHoldExpiresAt(null);
    setBookingExpiresAt(null);
    setQtyMap({});
    setSection(null);
    setOrderError(null);
    // kategori kursi bernomor: pemilihan tiket = peta venue; selain itu halaman Pilih Tiket event yang sama
    if (fromSeats) router.replace(venueHref);
    else if (view === "details") router.replace(selectHref);
    else scrollTop();
  }

  useEffect(() => {
    if (loading) return;
    try {
      sessionStorage.setItem(`wavy-checkout-${id}`, JSON.stringify({
        qtyMap, step, section, seats, holdExpiresAt, bookingExpiresAt, payMethod, origin, protection, waNotify,
        form: { fullName, email, phone, dobDay, dobMonth, dobYear, gender },
        holderNames: holders.map((h) => h.fullName),
      }));
    } catch { /* abaikan storage penuh */ }
  }, [loading, id, qtyMap, step, section, seats, holdExpiresAt, bookingExpiresAt, payMethod, origin, protection, waNotify, fullName, email, phone, dobDay, dobMonth, dobYear, gender, holders]);

  function dropStored() {
    try { sessionStorage.removeItem(`wavy-checkout-${id}`); } catch { /* abaikan */ }
  }

  const categories: TicketCategory[] = concert?.ticket_categories ?? [];

  const entries = categories
    .map((c) => ({ cat: c, qty: qtyMap[c.id] ?? 0 }))
    .filter((e) => e.qty > 0);

  const totalTickets = entries.reduce((s, e) => s + e.qty, 0);
  const totalPrice = entries.reduce((s, e) => s + Number(e.cat.price) * e.qty, 0);
  // satu entri per tiket; tiket 1 = data pemesan (form pertama)
  const holderValues: Holder[] = Array.from({ length: totalTickets }, (_, i) =>
    i === 0 ? { fullName, idNumber } : (holders[i] ?? emptyHolder)
  );
  const setHolder = (i: number, patch: Partial<Holder>) =>
    setHolders((prev) => {
      const next = Array.from({ length: Math.max(prev.length, i + 1) }, (_, k) => prev[k] ?? emptyHolder);
      next[i] = { ...next[i], ...patch };
      return next;
    });
  const soldOutCount = categories.filter((c) => c.remaining !== undefined && c.remaining <= 0).length;
  // status dari backend; selain "open" checkout dikunci (POST /orders juga akan menolak)
  const salesBlocked = !!concert && concert.sales_status !== "open";
  // Kanal dipilih di Detail Pesanan (wajib satu). Midtrans: disimpan di order -> enabled_payments Snap;
  // simulasi: dibawa ke halaman bayar demo (?method=). Hanya kanal yang dikirim backend yang tampil.
  const midtransLive = paymentMode === "midtrans" && MIDTRANS_ENABLED;
  const channels = midtransLive || paymentMode === "simulation" ? availableChannels(paymentConfig) : [];
  const showPaymentMethods = channels.length > 0;
  // biaya pembeli: rumus sama dengan backend (orderFees); nominal final dihitung server saat POST /orders
  const protectionPrice = paymentConfig?.fees?.protection_fee_per_ticket ?? 0;
  const protectionAvailable = protectionPrice > 0;
  const fees = previewFees(totalPrice, totalTickets, protectionAvailable && protection, paymentConfig?.fees);

  useEffect(() => {
    if (!summaryOpen) return;
    const onDown = (e: PointerEvent) => {
      if (summaryRef.current && !summaryRef.current.contains(e.target as Node)) setSummaryOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSummaryOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [summaryOpen]);

  // berpindah halaman: tutup ringkasan melayang
  useEffect(() => {
    const timer = setTimeout(() => setSummaryOpen(false), 0);
    return () => clearTimeout(timer);
  }, [view]);

  function scrollTop() {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // "Muat ulang ketersediaan tiket": ambil sisa kuota terbaru. Jumlah kategori section dipangkas ke sisa kuota;
  // kategori kursi bernomor tidak disentuh (kursinya sudah ditahan di peta).
  async function refreshAvailability() {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshLeft(REFRESH_SECONDS);
    const started = Date.now();
    const tick = setInterval(() => {
      setRefreshLeft(Math.max(0, REFRESH_SECONDS - Math.floor((Date.now() - started) / 1000)));
    }, 250);
    const countdown = new Promise<void>((resolve) => setTimeout(resolve, REFRESH_SECONDS * 1000));
    try {
      // request jalan bersamaan dengan hitung mundur; hasil diterapkan setelah 5 detik
      const [fresh] = await Promise.all([apiGet<ConcertDetail>(`/concerts/${id}`), countdown]);
      setConcert(fresh);
      setQtyMap((prev) => {
        const next: Record<number, number> = {};
        for (const c of fresh.ticket_categories ?? []) {
          const q = prev[c.id] ?? 0;
          if (q <= 0) continue;
          const v = c.selection_mode === "seat" ? q : Math.min(q, c.remaining ?? q);
          if (v > 0) next[c.id] = v;
        }
        return next;
      });
    } catch (err: unknown) {
      await countdown;
      toast.error(errorMessage(err));
    } finally {
      clearInterval(tick);
      setRefreshing(false);
    }
  }

  function checkSelection() {
    if (!concert || totalTickets === 0) {
      toast.error(t("pickAtLeastOne"));
      return false;
    }
    if (totalTickets > MAX_TICKETS) {
      toast.error(t("maxTickets", { max: MAX_TICKETS }));
      return false;
    }
    return true;
  }

  // Prefill dari profil (GET /me/checkout-profile) hanya untuk field yang masih kosong.
  async function prefillFromProfile() {
    if (prefilled) return;
    setPrefilled(true);
    setPrefillError(null);
    const u = getAuthUser<{ name?: string; email?: string }>();
    try {
      const p = await apiGet<CheckoutProfile>("/me/checkout-profile");
      setFullName((v) => v || p.name || u?.name || "");
      setEmail((v) => v || p.email || u?.email || "");
      setPhone((v) => v || (p.phone ? localPhone(p.phone) : ""));
      setIdNumber((v) => v || p.id_number);
      if (p.birth_date) {
        const [y, m, d] = p.birth_date.split("-");
        setDobYear((v) => v || y);
        setDobMonth((v) => v || String(Number(m)));
        setDobDay((v) => v || String(Number(d)));
      }
      if (p.gender === "L" || p.gender === "P") {
        const g = p.gender;
        setGender((v) => v || g);
      }
    } catch (err) {
      // prefill gagal tidak menghalangi checkout, tapi customer diberi tahu
      setPrefillError(errorMessage(err));
      setPrefilled(false);
    }
  }

  // Detail Pesanan dibuka langsung / setelah refresh: prefill field yang masih kosong (NIK tidak disimpan di storage)
  useEffect(() => {
    if (loading || view !== "details" || prefilled) return;
    const timer = setTimeout(() => void prefillFromProfile(), 0);
    return () => clearTimeout(timer);
    // prefillFromProfile hanya mengisi field kosong dan dijaga flag `prefilled`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, view, prefilled]);

  // "Pesan sekarang": mulai sesi pemesanan (sekali; kembali dari Detail Pesanan melanjutkan sisa waktu yang sama)
  function goToDetails() {
    if (salesBlocked || !checkSelection()) return;
    void prefillFromProfile();
    if (!seats && !bookingActive) {
      const { start, expiresAt } = newBookingWindow();
      setBookingExpiresAt(expiresAt);
      setNow(start);
    }
    setSummaryOpen(false);
    setOrigin("list");
    router.push(detailsHref);
    scrollTop();
  }

  function goBack() {
    setSummaryOpen(false);
    router.push(selectHref);
    scrollTop();
  }

  const formValues = (): CheckoutInput => ({
    fullName,
    email,
    phone: phone ? `+62${phone}` : "",
    idNumber,
    dob: { day: dobDay, month: dobMonth, year: dobYear },
    gender: gender as CheckoutInput["gender"],
    waConsent,
    holders: holderValues,
    agreeTerms: agreeTerms as true,
    agreeData: agreeData as true,
  });

  // validasi Zod yang sama dengan backend (lib/checkout-schema.ts); pesan per field tampil inline
  function validatePersonal() {
    const res = checkoutErrors(formValues());
    const errs: Record<string, string> = {};
    for (const [field, key] of Object.entries(res.errors ?? {})) errs[field] = t(`errors.${key}` as never);
    if (showPaymentMethods && !(payMethod && channels.includes(payMethod))) errs.payMethod = tl("paymentRequired");
    setFormErrors(errs);
    return Object.keys(errs).length ? null : res.data;
  }

  function setQty(catId: number, v: number) {
    // mengubah pilihan = kursi dari peta tidak berlaku lagi (hold di server habis sendiri)
    setSeats(null);
    setHoldExpiresAt(null);
    if (v <= 0) {
      setSection(null);
      // tidak ada tiket lagi = sesi pemesanan selesai
      setBookingExpiresAt(null);
      setQtyMap((prev) => {
        const next = { ...prev };
        delete next[catId];
        return next;
      });
      return;
    }
    // Satu kategori per checkout -> satu order -> total di detail order = total di sini.
    // Memilih kategori lain mengganti pilihan sebelumnya.
    const switching = Object.entries(qtyMap).some(([k, q]) => Number(k) !== catId && q > 0);
    if (switching) toast(t("oneCategorySwitched"));
    // section dari peta hanya berlaku untuk kategori yang dipilih di peta
    if (switching || !(catId in qtyMap)) setSection(null);
    setQtyMap({ [catId]: Math.min(v, MAX_TICKETS) });
  }

  async function handlePesan() {
    // waktu pemesanan habis: tidak ada order baru (modal kedaluwarsa tampil)
    if (timeUp || !bookingActive) return;
    if (salesBlocked || !checkSelection()) return;
    const data = validatePersonal();
    if (!data) {
      toast.error(t("errors.completeForm"));
      scrollTop();
      return;
    }
    // satu kategori per checkout = satu order (backend: total_price = harga x jumlah)
    const [entry] = entries;
    setSubmitting(true);
    setOrderError(null);
    try {
      const order = await apiPost<{ id: number }>("/orders", {
        event_id: Number(id),
        ticket_category_id: entry.cat.id,
        quantity: entry.qty,
        full_name: data.fullName,
        email: data.email,
        phone: data.phone,
        id_number: data.idNumber,
        birth_date: data.dob,
        gender: data.gender,
        wa_consent: data.waConsent,
        holders: data.holders.map((h) => ({ full_name: h.fullName, id_number: h.idNumber })),
        agree_terms: data.agreeTerms,
        agree_data: data.agreeData,
        save_to_profile: false,
        protection: protectionAvailable && protection,
        ...(payMethod ? { payment_channel: payMethod } : {}),
        ...(seats ? { seats } : {}),
      });
      dropStored();
      toast.success(t("created", { count: 1 }));
      // mode simulasi: halaman bayar demo dengan metode pilihan; mode midtrans: detail pesanan (tombol Snap)
      router.push(
        paymentMode === "simulation"
          ? `/orders/${order.id}/pay${payMethod && CHANNEL_TO_SIMULATED[payMethod] ? `?method=${CHANNEL_TO_SIMULATED[payMethod]}` : ""}`
          : `/orders/${order.id}`
      );
    } catch (err: unknown) {
      // server menolak field tertentu (aturan sama dengan klien): error inline di field itu
      const field = err instanceof ApiError && err.code === "VALIDATION_ERROR" ? err.details.field : undefined;
      if (err instanceof ApiError && (err.code === "SEAT_HOLD_EXPIRED" || err.code === "SEAT_TAKEN" || err.code === "SEATS_REQUIRED")) {
        // kursi tidak lagi ditahan: pilih ulang di peta (pesan tampil di peta)
        setSeats(null);
        setHoldExpiresAt(null);
        router.replace(`/concerts/${id}/venue?hold=expired`);
      } else if (typeof field === "string") {
        setFormErrors({ [formFieldFromApi(field)]: t(`errors.${messageKeyForApiField(field)}` as never) });
        scrollTop();
      } else {
        setOrderError({ error: err });
      }
      setSummaryOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  // QUOTA_EXCEEDED / ORDER_EXPIRED / INVALID_QUANTITY: ambil sisa kuota terbaru lalu kembali ke pilihan tiket
  async function handleReselect() {
    setOrderError(null);
    try {
      const fresh = await apiGet<ConcertDetail>(`/concerts/${id}`);
      setConcert(fresh);
      setQtyMap((prev) => {
        const next: Record<number, number> = {};
        for (const c of fresh.ticket_categories ?? []) {
          const q = Math.min(prev[c.id] ?? 0, c.remaining ?? 0);
          if (q > 0) next[c.id] = q;
        }
        return next;
      });
    } catch (err: unknown) {
      setOrderError({ error: err });
      return;
    }
    router.push(selectHref);
    scrollTop();
  }

  if (loading || !concert) {
    return (
      <div className="min-h-dvh bg-background">
        <CheckoutTopBar />
        <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6">
          {loadError && !loading ? (
            <ErrorState error={loadError} onRetry={() => setLoadNonce((n) => n + 1)} />
          ) : (
            <LoadingState label={t("loading")} />
          )}
        </div>
      </div>
    );
  }

  const eventDate = new Date(concert.date);
  const eventWhen = t("eventTime", {
    date: format.dateTime(eventDate, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }),
    time: format.dateTime(eventDate, { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }),
  });
  const salesEndText = (raw: string | null | undefined) => {
    if (!raw) return null;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return null;
    return tl("salesEnd", {
      date: format.dateTime(d, { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }),
      time: format.dateTime(d, { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }),
    });
  };
  const inputCls = (bad?: string) =>
    cn(
      "w-full rounded-lg border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-info focus:ring-2 focus:ring-info/20",
      bad ? "border-destructive" : "border-input"
    );
  const labelCls = "mb-1.5 block text-xs font-medium text-foreground/85";
  const errCls = "mt-1 text-xs text-destructive";
  const req = <span className="text-destructive" aria-hidden>*</span>;
  const months = Array.from({ length: 12 }, (_, i) => format.dateTime(new Date(2000, i, 1), { month: "long" }));
  const timer = mmss(timeLeft);
  const stepLine = (label: string) => (
    <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-foreground">
      <span>{tl.rich("stepOfLong", { step, total: 3, muted: (c) => <span className="text-muted-foreground">{c}</span> })}</span>
      <span aria-hidden className="h-1 w-1 rounded-full bg-primary" />
      <span className="font-semibold">{label}</span>
    </p>
  );
  const summaryPopover = summaryOpen && (
    <SummaryPopover entries={entries} section={section} seats={seats} totalTickets={totalTickets} totalPrice={totalPrice} />
  );

  // ===================================== Detail Pesanan =====================================
  if (view === "details") {
    const payDisabled = salesBlocked || submitting || !agreeTerms || !agreeData || totalTickets === 0 || timeUp || !bookingActive;
    const payLabel = submitting ? t("cta.processing") : tl("payNow");
    const sessionDate = format.dateTime(eventDate, { day: "numeric", month: "long", timeZone: "Asia/Jakarta" });
    const visitorTitle = tl("visitorHeading", { name: entries[0]?.cat.name ?? "", date: sessionDate });
    return (
      <div className="min-h-dvh bg-background">
        <CheckoutTopBar />
        <main className="mx-auto max-w-[1200px] px-4 pb-52 pt-6 sm:px-6 lg:pb-16 lg:pt-8">
          <button
            type="button"
            onClick={goBack}
            className="-ml-1 inline-flex items-center gap-1 rounded px-1 py-1 text-sm font-semibold text-info hover:underline"
          >
            <ChevronLeft className="h-4 w-4" />
            {t("cta.back")}
          </button>
          <div className="mt-3">{stepLine(tl("detailsStep"))}</div>
          <h1 className="mt-3 font-display text-2xl font-bold leading-tight tracking-tight text-foreground lg:text-[32px] lg:leading-10">
            {concert.title}
          </h1>
          <p className="mt-1.5 font-mono text-xs text-muted-foreground sm:text-sm">
            {eventWhen} · {concert.venue}
          </p>

          {salesBlocked && concert.sales_status !== "open" && (
            <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <p className="text-sm font-semibold leading-relaxed text-destructive">
                {sales.notOpen(concert.sales_status, concert.sales_start_at)}
              </p>
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_368px] lg:items-start lg:gap-8">
            <div className="min-w-0 space-y-6">
              {/* ---------- Pengunjung: satu form per tiket, judul = kategori (tanggal sesi) ---------- */}
              <section className="rounded-lg border border-border bg-background" aria-labelledby="co-visitors">
                <div className="border-b border-border px-5 py-4">
                  <h2 id="co-visitors" className="text-lg font-semibold text-foreground">{tl("visitors")}</h2>
                  {prefillError && (
                    <p role="alert" className="mt-1 text-xs font-semibold text-destructive">
                      {t("form.prefillFailed", { reason: prefillError })}
                    </p>
                  )}
                </div>
                {holderValues.map((h, i) => (
                  <fieldset key={i} className={cn("px-5 py-5", i > 0 && "border-t border-border")}>
                    <legend className="sr-only">{`${visitorTitle} · ${tl("ticketN", { n: i + 1 })}`}</legend>
                    <VisitorHeading
                      title={visitorTitle}
                      ticket={totalTickets > 1 ? tl("ticketN", { n: i + 1 }) : null}
                      seat={seats?.[i] ? tv("label", seats[i]) : null}
                    />
                    {i === 0 ? (
                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="co-name" className={labelCls}>{t("form.fullName")}{req}</label>
                          <input id="co-name" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls(formErrors.fullName)} placeholder={t("form.fullNamePlaceholder")} autoComplete="name" aria-invalid={!!formErrors.fullName} aria-describedby={formErrors.fullName ? "co-name-err" : undefined} />
                          {formErrors.fullName && <p id="co-name-err" className={errCls}>{formErrors.fullName}</p>}
                        </div>
                        <div>
                          <label htmlFor="co-email" className={labelCls}>{t("form.email")}{req}</label>
                          <input id="co-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls(formErrors.email)} placeholder={t("form.emailPlaceholder")} autoComplete="email" aria-invalid={!!formErrors.email} aria-describedby={formErrors.email ? "co-email-err" : undefined} />
                          {formErrors.email && <p id="co-email-err" className={errCls}>{formErrors.email}</p>}
                        </div>
                        <div>
                          <label htmlFor="co-phone" className={labelCls}>{t("form.phone")}{req}</label>
                          <div className={cn("flex overflow-hidden rounded-lg border bg-background focus-within:border-info focus-within:ring-2 focus-within:ring-info/20", formErrors.phone ? "border-destructive" : "border-input")}>
                            <span aria-label={tl("countryCode")} className="flex shrink-0 items-center border-r border-input bg-surface px-3 font-mono text-sm text-foreground/85">
                              +62
                            </span>
                            <input id="co-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(localPhone(e.target.value))} className="min-w-0 flex-1 bg-transparent px-3 py-2.5 font-mono text-sm text-foreground outline-none placeholder:text-muted-foreground/60" placeholder="812 3456 7890" autoComplete="tel-national" aria-invalid={!!formErrors.phone} aria-describedby={formErrors.phone ? "co-phone-err" : undefined} />
                          </div>
                          {formErrors.phone && <p id="co-phone-err" className={errCls}>{formErrors.phone}</p>}
                        </div>
                        <div>
                          <label htmlFor="co-id" className={labelCls}>{tl("idNumberLabel")}{req}</label>
                          <input id="co-id" inputMode="numeric" maxLength={20} value={idNumber} onChange={(e) => setIdNumber(e.target.value.replace(/[^\d\s]/g, ""))} className={cn(inputCls(formErrors.idNumber), "font-mono")} placeholder={t("form.idNumberPlaceholder")} autoComplete="off" aria-invalid={!!formErrors.idNumber} aria-describedby={formErrors.idNumber ? "co-id-err" : undefined} />
                          {formErrors.idNumber && <p id="co-id-err" className={errCls}>{formErrors.idNumber}</p>}
                        </div>
                        <fieldset>
                          <legend className={labelCls}>{t("form.dob")}{req}</legend>
                          <div className="flex gap-2">
                            <input inputMode="numeric" maxLength={2} aria-label={t("form.dobDay")} value={dobDay} onChange={(e) => setDobDay(e.target.value.replace(/\D/g, ""))} className={cn(inputCls(formErrors.dob), "w-14 min-w-0 shrink-0 text-center font-mono")} placeholder={t("form.dobDayPlaceholder")} />
                            <div className="relative min-w-0 flex-1">
                              <select
                                value={dobMonth}
                                aria-label={t("form.dobMonth")}
                                onChange={(e) => setDobMonth(e.target.value)}
                                className={cn(inputCls(formErrors.dob), "appearance-none pr-8", !dobMonth && "text-muted-foreground/70")}
                              >
                                <option value="" disabled>{t("form.dobMonthPlaceholder")}</option>
                                {months.map((m, k) => (
                                  <option key={k} value={k + 1}>{m}</option>
                                ))}
                              </select>
                              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
                            </div>
                            <input inputMode="numeric" maxLength={4} aria-label={t("form.dobYear")} value={dobYear} onChange={(e) => setDobYear(e.target.value.replace(/\D/g, ""))} className={cn(inputCls(formErrors.dob), "w-[72px] min-w-0 shrink-0 text-center font-mono")} placeholder={t("form.dobYearPlaceholder")} />
                          </div>
                          {formErrors.dob && <p className={errCls}>{formErrors.dob}</p>}
                        </fieldset>
                        <fieldset>
                          <legend className={labelCls}>{t("form.gender")}{req}</legend>
                          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-2">
                            {(["L", "P"] as const).map((g) => (
                              <label key={g} className="flex cursor-pointer items-center gap-2 text-sm text-foreground/85">
                                <input type="radio" name="gender" checked={gender === g} onChange={() => setGender(g)} className="h-4 w-4 accent-info" />
                                {g === "L" ? t("form.male") : t("form.female")}
                              </label>
                            ))}
                          </div>
                          {formErrors.gender && <p className={errCls}>{formErrors.gender}</p>}
                        </fieldset>
                      </div>
                    ) : (
                      <HolderFields i={i} holder={h} errors={formErrors} onChange={setHolder} labelCls={labelCls} errCls={errCls} inputCls={inputCls} req={req} />
                    )}
                  </fieldset>
                ))}
              </section>

              {/* ---------- Metode pembayaran: accordion per kategori Snap ---------- */}
              {showPaymentMethods ? (
                <PaymentMethodPicker
                  channels={channels}
                  value={payMethod}
                  onChange={(m) => {
                    setPayMethod(m);
                    setFormErrors((prev) => {
                      const next = { ...prev };
                      delete next.payMethod;
                      return next;
                    });
                  }}
                  error={formErrors.payMethod}
                  poweredByMidtrans={midtransLive}
                />
              ) : (
                <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface px-4 py-3">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <p className="text-sm leading-relaxed text-foreground/85">{t("paymentNoticeManual")}</p>
                </div>
              )}

              {orderError && (
                <OrderErrorAlert value={orderError} concertId={id} onRetry={handlePesan} onReselect={handleReselect} />
              )}
            </div>

            {/* ---------- Ringkasan Pesanan (sticky di desktop; di mobile di bawah form) ---------- */}
            <aside id="co-summary-panel" className="min-w-0 lg:sticky lg:top-24">
              <div className="overflow-hidden rounded-lg border border-border bg-background">
                {bookingActive && (
                  <div className="hidden lg:block">
                    <BookingTimer timer={timer} urgent={timeLeft < 60} label={tl("timeLeft")} />
                  </div>
                )}
                <div className="px-5 py-5">
                  <h2 className="text-lg font-semibold text-foreground">{tl("summaryTitle")}</h2>
                  <OrderLines entries={entries} section={section} seats={seats} lineTotal when={sessionDate} />
                  <div className="my-4 h-px bg-border" />
                  <dl className="space-y-3 text-sm">
                    <FeeRow label={tl("subtotal", { count: totalTickets })} value={formatIDR(totalPrice)} />
                    {fees.platformFee > 0 && (
                      <FeeRow label={tl("platformFee")} note={tl("nonRefundable")} value={formatIDR(fees.platformFee)} />
                    )}
                    {fees.protectionFee > 0 && (
                      <FeeRow label={tl("protectionFee")} note={tl("nonRefundable")} value={formatIDR(fees.protectionFee)} />
                    )}
                  </dl>
                  <div className="mt-4 flex items-center justify-between gap-4 border-t border-border pt-4">
                    <span className="text-base font-bold text-foreground">{tl("grandTotal")}</span>
                    <span className="font-mono text-lg font-bold text-foreground">{formatIDR(fees.grandTotal)}</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                <WhatsAppConsent checked={waNotify} onChange={setWaNotify} />
                {protectionAvailable && (
                  <ProtectionCard price={formatIDR(protectionPrice)} on={protection} onChange={setProtection} />
                )}
                <div className="space-y-2.5 px-1 pt-1">
                  <Agreement checked={agreeTerms} onChange={setAgreeTerms} error={formErrors.agreeTerms}>
                    {tl.rich("agreeTermsShort", {
                      link: (c) => <Link href="/terms" target="_blank" className="font-bold text-info hover:underline">{c}</Link>,
                    })}
                  </Agreement>
                  <Agreement checked={agreeData} onChange={setAgreeData} error={formErrors.agreeData}>
                    {tl.rich("agreeDataShort", {
                      link: (c) => <Link href="/privacy" target="_blank" className="font-bold text-info hover:underline">{c}</Link>,
                    })}
                  </Agreement>
                </div>
                <button
                  type="button"
                  onClick={handlePesan}
                  disabled={payDisabled}
                  className="hidden h-12 w-full rounded-lg bg-info text-base font-semibold text-info-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:hover:brightness-100 lg:block"
                >
                  {payLabel}
                </button>
              </div>
            </aside>
          </div>
        </main>

        {/* ---------- Mobile: bar bawah (sisa waktu + total + bayar), ringkasan bisa dibuka ---------- */}
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
          {bookingActive && <BookingTimer timer={timer} urgent={timeLeft < 60} label={tl("timeLeft")} compact />}
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div ref={summaryRef} className="relative min-w-0">
              <p className="text-xs text-muted-foreground">{tl("grandTotal")}</p>
              <p className="truncate font-mono text-base font-bold leading-snug text-foreground">{formatIDR(fees.grandTotal)}</p>
              <button
                type="button"
                onClick={() => document.getElementById("co-summary-panel")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                aria-controls="co-summary-panel"
                className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-medium text-info hover:underline"
              >
                {tl("seeMore")}
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={handlePesan}
              disabled={payDisabled}
              className="h-12 shrink-0 rounded-lg bg-info px-5 text-sm font-semibold text-info-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
            >
              {payLabel}
            </button>
          </div>
        </div>
        {timeUp && !submitting && <TimeUpModal onRestart={restartAfterTimeUp} />}
      </div>
    );
  }

  // ===================================== Pilih Tiket =====================================
  // bar bawah ala Loket: muncul setelah ada tiket dipilih
  const showBar = totalTickets > 0;

  return (
    <div className="flex min-h-dvh flex-col bg-background lg:h-dvh lg:overflow-hidden">
      <CheckoutTopBar />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Kanan (desktop) / atas (mobile): poster event di atas latar blur dari gambar yang sama */}
        <EventVisual poster={concert.poster_url} banner={concert.banner_url} title={concert.title} />

        {/* Kiri: info event + pilihan tiket, scroll sendiri; bar bawah menempel di kolom ini */}
        <div className="relative z-10 -mt-4 flex min-w-0 flex-col rounded-t-2xl bg-background lg:order-first lg:mt-0 lg:w-[40%] lg:min-w-[440px] lg:max-w-[640px] lg:shrink-0 lg:rounded-none lg:border-r lg:border-border">
          <div
            ref={scrollRef}
            className={cn(
              "px-4 pt-5 sm:px-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pb-10",
              showBar ? (bookingActive ? "pb-56" : "pb-44") : "pb-10"
            )}
          >
            {stepLine(tl("pickTicket"))}
            <h1 className="mt-4 font-display text-2xl font-bold leading-tight tracking-tight text-foreground lg:text-[32px] lg:leading-10">
              {concert.title}
            </h1>
            {concert.organizer?.name && (
              <div className="mt-3 flex items-center gap-2">
                <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                  {concert.organizer.name.trim().charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 leading-tight">
                  <p className="text-xs text-muted-foreground">{tl("organizedBy")}:</p>
                  <p className="truncate text-sm font-semibold uppercase text-foreground">{concert.organizer.name}</p>
                </div>
              </div>
            )}
            <p className="mt-4 text-lg font-semibold text-foreground">{tl("platform")}</p>

            {salesBlocked && concert.sales_status !== "open" && (
              <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <p className="text-sm font-semibold leading-relaxed text-destructive">
                  {sales.notOpen(concert.sales_status, concert.sales_start_at)}
                </p>
              </div>
            )}

            {/* Muat ulang: tombol berubah jadi bar abu muda dengan jam kecil + hitung mundur 5 detik */}
            <button
              type="button"
              onClick={refreshAvailability}
              disabled={refreshing}
              aria-live="polite"
              aria-busy={refreshing}
              className={cn(
                "mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-lg px-6 text-sm font-semibold transition",
                refreshing
                  ? "cursor-wait bg-muted/60 text-muted-foreground"
                  : "bg-info-subtle text-info hover:bg-info/15"
              )}
            >
              {refreshing ? (
                <>
                  <Clock className="h-4 w-4" aria-hidden />
                  <span className="font-mono tabular-nums">00:{String(refreshLeft).padStart(2, "0")}</span>
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" aria-hidden />
                  {tl("refresh")}
                </>
              )}
            </button>

            <div className="mt-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
              <p className="text-xs text-muted-foreground">{t("oneCategoryHint")}</p>
              {/* hanya event berdenah; tanpa denah /venue dialihkan balik ke sini (main a446b06) */}
              {concert.venue_template && (
                <Link href={`/concerts/${id}/venue`} className="text-xs font-semibold text-info hover:underline">
                  {t("venueMap")}
                </Link>
              )}
            </div>

            {soldOutCount > 0 && (
              <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/5 px-3.5 py-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <p className="text-xs leading-relaxed text-warning">{t("soldOutWarning", { count: soldOutCount })}</p>
              </div>
            )}

            {concert.seatmap?.images?.length ? (
              <div className="mt-4 overflow-hidden rounded-lg border border-border bg-background p-4">
                <ConcertSeatmap seatmap={concert.seatmap} />
              </div>
            ) : null}

            {categories.length === 0 ? (
              <p className="mt-4 rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                {t("noCategories")}
              </p>
            ) : (
              <ul className="mt-4 space-y-4">
                {categories.map((cat) => {
                  const price = Number(cat.price);
                  const soldOut = cat.remaining !== undefined && cat.remaining <= 0;
                  // v3: tiap kategori punya periode sendiri; selain "open" tidak bisa dipilih (POST /orders juga menolak)
                  const catStatus: SalesStatus = soldOut ? "sold_out" : (cat.sales_status ?? "open");
                  const notOnSale = !soldOut && catStatus !== "open";
                  const period = sales.window(cat.sales_start_at ?? null, cat.sales_end_at ?? null);
                  const qty = qtyMap[cat.id] ?? 0;
                  const selected = qty > 0;
                  const maxQty = Math.max(1, Math.min(MAX_TICKETS, cat.remaining ?? MAX_TICKETS));
                  const endText = salesEndText(cat.sales_end_at ?? concert.sales_end_at);
                  // benefits kosong / hanya "-" dari form EO = pakai catatan harga
                  const benefits = cat.benefits?.trim();
                  const description = benefits && !/^[-–—]+$/.test(benefits) ? benefits : t("priceNote");
                  return (
                    <li
                      key={cat.id}
                      className={cn(
                        "relative overflow-hidden rounded-lg border bg-background shadow-sm transition-colors",
                        soldOut ? "border-border" : selected ? "border-info ring-1 ring-info/25" : "border-border"
                      )}
                    >
                      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", soldOut ? "bg-muted-foreground/40" : "bg-primary")} />
                      <div className="pl-[18px] pr-4 pt-4">
                        <h2 className={cn("flex items-center gap-1.5 text-base font-medium", soldOut ? "text-muted-foreground" : "text-foreground")}>
                          {soldOut && <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />}
                          {cat.name}
                        </h2>
                        <p className="mt-1 font-mono text-[11px] text-muted-foreground">{eventWhen}</p>
                        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{description}</p>
                        {notOnSale && period && (
                          <p className="mt-1 font-mono text-[11px] text-muted-foreground">{t("categoryPeriod", { period })}</p>
                        )}
                        {soldOut && <p className="mt-2 text-xs font-semibold text-destructive">{t("soldOutCategory")}</p>}
                        <div className="mt-3 border-t border-dashed border-border" />
                        <div className="flex min-h-[66px] items-center justify-between gap-3 py-3">
                          <span className={cn("font-mono text-base font-bold", soldOut ? "text-muted-foreground line-through" : "text-foreground")}>
                            {formatIDR(price)}
                          </span>
                          {soldOut ? (
                            <span className="inline-flex items-center rounded-full bg-destructive/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-destructive">
                              {t("soldOutBadge")}
                            </span>
                          ) : notOnSale ? (
                            <SalesBadge status={catStatus} />
                          ) : cat.selection_mode === "seat" ? (
                            selected && seats ? (
                              <span className="rounded-lg border border-info bg-info-subtle px-4 py-2 font-mono text-sm font-semibold text-info">
                                {t("seatCount", { count: qty })}
                              </span>
                            ) : (
                              <Link
                                href={`/concerts/${id}/venue`}
                                className="inline-flex h-[42px] items-center rounded-lg border border-info px-4 text-sm font-medium text-info transition hover:bg-info-subtle"
                              >
                                {t("pickSeats")}
                              </Link>
                            )
                          ) : (
                            <div className="flex items-center gap-2">
                              {selected && (
                                <button
                                  type="button"
                                  onClick={() => setQty(cat.id, 0)}
                                  disabled={salesBlocked}
                                  aria-label={tl("removeTicket", { name: cat.name })}
                                  className="flex h-[42px] w-[42px] items-center justify-center rounded-lg bg-destructive/10 text-destructive transition hover:bg-destructive/15 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                              <div className="relative">
                                <select
                                  value={qty}
                                  disabled={salesBlocked}
                                  aria-label={t("quantityFor", { name: cat.name })}
                                  onChange={(e) => setQty(cat.id, Number(e.target.value))}
                                  className={cn(
                                    "h-[42px] cursor-pointer appearance-none rounded-lg border border-info bg-background pl-4 pr-9 text-base font-medium text-info outline-none transition focus:ring-2 focus:ring-info/30 disabled:cursor-not-allowed disabled:border-input disabled:text-muted-foreground",
                                    selected ? "min-w-[72px] font-mono" : "min-w-[82px]"
                                  )}
                                >
                                  {!selected && (
                                    <option value={0} disabled hidden>
                                      {tl("pick")}
                                    </option>
                                  )}
                                  {Array.from({ length: maxQty }, (_, n) => (
                                    <option key={n + 1} value={n + 1}>{n + 1}</option>
                                  ))}
                                </select>
                                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-info" />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      {endText && (
                        <p className="bg-gradient-to-l from-info-subtle to-transparent px-4 py-1.5 text-right font-mono text-[10px] font-medium text-muted-foreground">
                          {endText}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {showPaymentMethods && <PaymentMethods channels={channels} poweredByMidtrans={midtransLive} />}
          </div>

          {/* Bar bawah: countdown kuning (sesi pemesanan aktif) di atas subtotal + Pesan sekarang */}
          {showBar && (
            <div className="fixed inset-x-0 bottom-0 z-40 bg-background pb-[env(safe-area-inset-bottom)] lg:static lg:z-20 lg:shrink-0 lg:pb-0">
              {bookingActive && <BookingTimer timer={timer} urgent={timeLeft < 60} label={tl("timeLeft")} bar />}
              <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-4">
                <div ref={summaryRef} className="relative min-w-0">
                  <p className="text-xs text-muted-foreground">{tl("subtotal", { count: totalTickets })}</p>
                  <p className="truncate font-mono text-base font-bold leading-snug text-foreground">{formatIDR(totalPrice)}</p>
                  <button
                    type="button"
                    onClick={() => setSummaryOpen((v) => !v)}
                    aria-expanded={summaryOpen}
                    aria-controls="co-summary"
                    className="mt-1 inline-flex items-center gap-1.5 rounded text-sm font-medium text-info hover:underline"
                  >
                    {summaryOpen ? tl("seeLess") : tl("seeMore")}
                    <ChevronUp className={cn("h-4 w-4 transition-transform duration-200", summaryOpen && "rotate-180")} />
                  </button>
                  {summaryPopover}
                </div>
                <button
                  type="button"
                  onClick={goToDetails}
                  disabled={salesBlocked || totalTickets === 0 || submitting}
                  className="h-12 shrink-0 rounded-lg bg-info px-5 text-sm font-semibold text-info-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-muted-foreground/70 disabled:hover:brightness-100 sm:px-6 sm:text-base"
                >
                  {t("cta.order")}
                </button>
              </div>
              <p className="-mt-2 px-4 pb-3 text-[11px] leading-snug text-muted-foreground">{t("termsHint")}</p>
            </div>
          )}
        </div>
      </div>
      {timeUp && !submitting && <TimeUpModal onRestart={restartAfterTimeUp} />}
    </div>
  );
}

/** Header putih tipis ala Loket: logo Wavy + pilihan bahasa. */
function CheckoutTopBar() {
  return (
    <header className="sticky top-0 z-50 h-16 shrink-0 border-b border-border bg-background">
      <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-16">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <WavyIcon size={28} />
          <span className="font-display text-2xl font-bold tracking-tight text-foreground">Wavy</span>
        </Link>
        <LocaleToggle />
      </div>
    </header>
  );
}

/**
 * Sisa waktu pemesanan dengan latar kuning. `bar` = bar Loket di bawah kolom kiri Pilih Tiket
 * (68px desktop: MM:SS | garis | label); `compact` = bar bawah mobile Detail Pesanan; default = kepala ringkasan.
 */
function BookingTimer({ timer, urgent, label, bar, compact }: { timer: string; urgent: boolean; label: string; bar?: boolean; compact?: boolean }) {
  return (
    <div
      role="timer"
      aria-label={`${label} ${timer}`}
      className={cn(
        "flex items-center bg-highlight text-highlight-foreground",
        bar ? "h-12 gap-3 px-4 lg:h-[68px] lg:gap-4 lg:px-6" : compact ? "h-10 gap-3 px-4" : "h-14 gap-4 px-5"
      )}
    >
      <span
        className={cn(
          "font-mono font-bold tabular-nums",
          bar ? "text-xl lg:text-2xl" : compact ? "text-base" : "text-xl",
          urgent && "text-destructive"
        )}
      >
        {timer}
      </span>
      <span aria-hidden className={cn("w-px bg-highlight-foreground/25", bar ? "h-6 lg:h-8" : "h-5")} />
      <span className={cn("font-medium", bar ? "text-sm" : "text-xs sm:text-sm")}>{label}</span>
    </div>
  );
}

/** Judul form pengunjung ala Loket: kategori (tanggal sesi), nomor tiket bila lebih dari satu, kursi dari peta. */
function VisitorHeading({ title, ticket, seat }: { title: string; ticket?: string | null; seat?: string | null }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <h3 className="text-base font-semibold uppercase text-foreground">{title}</h3>
      {(ticket || seat) && (
        <span className="font-mono text-xs text-muted-foreground">
          {ticket}
          {ticket && seat && " · "}
          {seat && <span className="font-medium text-info">{seat}</span>}
        </span>
      )}
    </div>
  );
}

function HolderFields({
  i,
  holder,
  errors,
  onChange,
  labelCls,
  errCls,
  inputCls,
  req,
}: {
  i: number;
  holder: Holder;
  errors: Record<string, string>;
  onChange: (i: number, patch: Partial<Holder>) => void;
  labelCls: string;
  errCls: string;
  inputCls: (bad?: string) => string;
  req: ReactNode;
}) {
  const t = useTranslations("Checkout");
  const tl = useTranslations("Checkout.layout");
  const nameErr = errors[`holders.${i}.fullName`];
  const nikErr = errors[`holders.${i}.idNumber`];
  return (
    <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor={`co-h${i}-name`} className={labelCls}>{t("form.fullName")}{req}</label>
        <input id={`co-h${i}-name`} value={holder.fullName} onChange={(e) => onChange(i, { fullName: e.target.value })} className={inputCls(nameErr)} placeholder={t("form.fullNamePlaceholder")} autoComplete="off" aria-invalid={!!nameErr} />
        {nameErr && <p className={errCls}>{nameErr}</p>}
      </div>
      <div>
        <label htmlFor={`co-h${i}-id`} className={labelCls}>{tl("idNumberLabel")}{req}</label>
        <input id={`co-h${i}-id`} inputMode="numeric" maxLength={20} value={holder.idNumber} onChange={(e) => onChange(i, { idNumber: e.target.value.replace(/[^\d\s]/g, "") })} className={cn(inputCls(nikErr), "font-mono")} placeholder={t("form.idNumberPlaceholder")} autoComplete="off" aria-invalid={!!nikErr} />
        {nikErr && <p className={errCls}>{nikErr}</p>}
      </div>
    </div>
  );
}

/**
 * Poster/banner event di atas latar blur gambar yang sama. Desktop: kolom kanan yang diam saat kolom kiri
 * di-scroll. Mobile: blok di atas konten. Banner landscape memenuhi lebar; poster portrait setinggi area.
 */
function EventVisual({ poster, banner, title }: { poster?: string | null; banner?: string | null; title: string }) {
  const { src, imgProps } = useEventImage(poster, banner, 2);
  const [portrait, setPortrait] = useState(false);
  return (
    <div className="relative overflow-hidden bg-muted lg:min-h-0 lg:flex-1">
      {src ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover blur-[40px]" />
          <div className={cn("relative flex items-center justify-center lg:h-full", portrait ? "px-4 py-8 lg:p-10" : "py-10 lg:py-0")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              {...imgProps}
              onLoad={(e) => {
                imgProps.onLoad(e);
                const el = e.currentTarget;
                setPortrait(el.naturalHeight > el.naturalWidth);
              }}
              src={src}
              alt={title}
              loading="eager"
              className={cn(
                "relative block object-contain",
                portrait ? "h-auto max-h-[60vh] w-auto max-w-full rounded-lg shadow-xl lg:max-h-full" : "h-auto w-full"
              )}
            />
          </div>
        </>
      ) : (
        <div className="relative aspect-[2/1] lg:aspect-auto lg:h-full">
          <PosterFallback title={title} size="lg" className="absolute inset-0" />
        </div>
      )}
    </div>
  );
}

// Logo per kanal Snap. Kanal tanpa berkas logo di /public ditampilkan sebagai nama singkat (tanpa logo dari luar).
const CHANNEL_LOGOS: Record<PaymentChannel, readonly string[]> = {
  credit_card: ["/images/footer/Visa_Inc._logo_(2021–present).svg.webp", "/images/footer/Mastercard-logo.svg.webp"],
  bca_va: ["/images/footer/Bank_Central_Asia.svg.webp"],
  echannel: ["/images/footer/Bank_Mandiri_logo_2016.svg.webp"],
  bni_va: ["/images/footer/Bank_Negara_Indonesia_logo.svg.webp"],
  bri_va: ["/images/footer/bri.png"],
  permata_va: [],
  cimb_va: [],
  bsi_va: ["/images/footer/Bank_Syariah_Indonesia.svg.webp"],
  gopay: ["/images/footer/Gopay_logo.svg.webp"],
  shopeepay: ["/images/footer/shopeepay.png"],
  ovo: ["/images/footer/Logo_ovo_purple.svg.webp"],
  dana: ["/images/footer/Dana_logo.png"],
  akulaku: [],
  kredivo: [],
  qris: ["/images/footer/Logo_QRIS.svg.webp"],
};

function ChannelLogo({ channel, className }: { channel: PaymentChannel; className?: string }) {
  const tc = useTranslations("Checkout.layout.channelShort");
  const tn = useTranslations("Checkout.layout.channels");
  const logos = CHANNEL_LOGOS[channel];
  if (!logos.length)
    return (
      <span title={tn(channel)} className="rounded border border-border px-1 font-display text-[10px] font-bold leading-4 text-foreground/80">
        {tc(channel)}
      </span>
    );
  return (
    <span className={cn("flex h-full items-center gap-1", className)}>
      {logos.map((src) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={src} src={src} alt={tn(channel)} title={tn(channel)} loading="lazy" className="max-h-full max-w-full object-contain" />
      ))}
    </span>
  );
}

/** Baris logo di bawah daftar tiket (Pilih Tiket): hanya kanal yang aktif. */
function PaymentMethods({ channels, poweredByMidtrans }: { channels: readonly PaymentChannel[]; poweredByMidtrans: boolean }) {
  const tl = useTranslations("Checkout.layout");
  return (
    <section className="mt-8 border-t border-border pt-6 text-center">
      <h2 className="text-xs font-semibold text-foreground">{tl("paymentMethods")}</h2>
      <ul className="mx-auto mt-4 flex max-w-md flex-wrap items-center justify-center gap-x-3 gap-y-3 sm:max-w-none">
        {channels.map((c) => (
          <li key={c} className="flex h-6 items-center justify-center">
            <ChannelLogo channel={c} />
          </li>
        ))}
      </ul>
      {poweredByMidtrans && (
        <>
          <div className="mx-auto mt-6 h-px bg-border" />
          <p className="mt-4 text-xs font-semibold text-foreground">{tl("poweredBy")}</p>
          <p className="mt-1 font-display text-lg font-bold tracking-tight text-foreground">Midtrans</p>
        </>
      )}
    </section>
  );
}

/**
 * Metode pembayaran: satu kartu, satu baris per kategori kanal Midtrans (Credit Card, Virtual Account, Wallet,
 * PayLater, QR) yang bisa dibuka-tutup. Isinya grid logo + nama kanal, satu kanal terpilih untuk seluruh checkout.
 * QRIS terpilih -> kartu "Informasi Pembayaran".
 */
function PaymentMethodPicker({
  channels,
  value,
  onChange,
  error,
  poweredByMidtrans,
}: {
  channels: readonly PaymentChannel[];
  value: PaymentChannel | null;
  onChange: (m: PaymentChannel) => void;
  error?: string;
  poweredByMidtrans: boolean;
}) {
  const tl = useTranslations("Checkout.layout");
  const tg = useTranslations("Checkout.layout.payGroups");
  const tn = useTranslations("Checkout.layout.channels");
  const groups = PAYMENT_CHANNEL_GROUPS.map((g) => ({
    key: g.key,
    channels: (g.channels as readonly PaymentChannel[]).filter((c) => channels.includes(c)),
  })).filter((g) => g.channels.length > 0);
  const [open, setOpen] = useState<string | null>(() => groups.find((g) => value && g.channels.includes(value))?.key ?? null);
  return (
    <section className={cn("rounded-lg border bg-background", error ? "border-destructive" : "border-border")} aria-labelledby="co-pay-title">
      <div className="border-b border-border px-4 py-4 sm:px-6">
        <h2 id="co-pay-title" className="font-display text-lg font-bold text-foreground">{tl("paymentTitle")}</h2>
        {error && <p role="alert" className="mt-1 text-xs font-semibold text-destructive">{error}</p>}
      </div>
      <ul className="divide-y divide-border">
        {groups.map((g) => {
          const expanded = open === g.key;
          const picked = value && g.channels.includes(value) ? value : null;
          return (
            <li key={g.key}>
              <button
                type="button"
                onClick={() => setOpen(expanded ? null : g.key)}
                aria-expanded={expanded}
                aria-controls={`co-pay-${g.key}`}
                className="flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-surface sm:px-6"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-foreground">{tg(g.key)}</span>
                  {picked && <span className="mt-0.5 block text-xs font-medium text-info">{tn(picked)}</span>}
                </span>
                {!expanded && (
                  <span className="hidden items-center gap-2 sm:flex" aria-hidden>
                    {g.channels.map((c) => (
                      <span key={c} className="flex h-5 w-9 items-center justify-center">
                        <ChannelLogo channel={c} />
                      </span>
                    ))}
                  </span>
                )}
                <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200", expanded && "rotate-180")} />
              </button>
              {expanded && (
                <div id={`co-pay-${g.key}`} className="px-4 pb-4 sm:px-6">
                  <div role="radiogroup" aria-label={tg(g.key)} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {g.channels.map((c) => {
                      const checked = value === c;
                      return (
                        <label
                          key={c}
                          className={cn(
                            "flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm font-medium transition",
                            checked ? "border-info bg-info-subtle text-foreground" : "border-border bg-background text-foreground/85 hover:bg-surface"
                          )}
                        >
                          <input
                            type="radio"
                            name="co-pay-channel"
                            value={c}
                            checked={checked}
                            onChange={() => onChange(c)}
                            className="peer sr-only"
                          />
                          <span className="flex h-6 w-12 shrink-0 items-center justify-center">
                            <ChannelLogo channel={c} />
                          </span>
                          <span className="min-w-0 flex-1 truncate">{tn(c)}</span>
                          {checked && <Check className="h-4 w-4 shrink-0 text-info" />}
                        </label>
                      );
                    })}
                  </div>
                  {value === "qris" && g.channels.includes("qris") && (
                    <div className="mt-2 rounded-lg border border-border bg-background px-4 py-3">
                      <p className="text-sm font-semibold text-foreground">{tl("paymentInfo")}</p>
                      <p className="mt-1.5 text-xs leading-relaxed text-foreground/80">{tl("qrisInfo")}</p>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {poweredByMidtrans && (
        <p className="border-t border-border px-4 py-3 text-center text-xs text-muted-foreground sm:px-6">
          {tl("poweredBy")} <span className="font-display font-bold text-foreground">Midtrans</span>
        </p>
      )}
    </section>
  );
}

/** Baris rincian biaya di ringkasan (label + catatan kecil di bawahnya, nominal di kanan). */
function FeeRow({ label, note, value }: { label: string; note?: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="min-w-0 text-muted-foreground">
        {label}
        {note && <span className="block text-xs">{note}</span>}
      </dt>
      <dd className="shrink-0 font-mono text-foreground">{value}</dd>
    </div>
  );
}

/** Kartu hijau muda: persetujuan notifikasi WhatsApp (wa_consent Ya/Tidak). */
function WhatsAppConsent({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  const tl = useTranslations("Checkout.layout");
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-success/25 bg-success/10 px-4 py-3.5">
      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success text-background">
        <MessageCircle className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">{tl("waTitle")}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-foreground/80">{tl("waDesc")}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-success"
      />
    </label>
  );
}

/** Kartu biru muda Paket Proteksi: harga per orang, S&K, tombol Ubah; status hijau bila aktif. */
function ProtectionCard({ price, on, onChange }: { price: string; on: boolean; onChange: (v: boolean) => void }) {
  const tl = useTranslations("Checkout.layout");
  const [editing, setEditing] = useState(false);
  return (
    <div className="overflow-hidden rounded-lg border border-info/20 bg-info-subtle">
      <div className="flex items-start gap-3 px-4 py-3.5">
        <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background text-info">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">{tl("protectionTitle")}</p>
          <p className="mt-0.5 font-mono text-xs text-foreground/80">{tl("protectionPrice", { price })}</p>
          <Link href="/terms" target="_blank" className="mt-0.5 inline-block text-xs font-bold text-info hover:underline">
            {tl("protectionTerms")}
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          aria-expanded={editing}
          className="shrink-0 rounded-md border border-info bg-background px-3 py-1.5 text-xs font-semibold text-info transition hover:bg-info/5"
        >
          {tl("change")}
        </button>
      </div>
      {editing && (
        <div role="radiogroup" aria-label={tl("protectionTitle")} className="space-y-2 border-t border-info/15 px-4 py-3">
          {[true, false].map((v) => (
            <label key={String(v)} className="flex cursor-pointer items-center gap-2.5 text-xs text-foreground">
              <input
                type="radio"
                name="co-protection"
                checked={on === v}
                onChange={() => {
                  onChange(v);
                  setEditing(false);
                }}
                className="h-4 w-4 accent-info"
              />
              {v ? tl("protectionOn", { price }) : tl("protectionOff")}
            </label>
          ))}
        </div>
      )}
      <p
        className={cn(
          "flex items-center gap-2 px-4 py-2.5 text-xs font-semibold",
          on ? "bg-success/15 text-foreground" : "bg-background/60 text-muted-foreground"
        )}
      >
        {on && <CircleCheck aria-hidden className="h-4 w-4 shrink-0 text-success" />}
        {on ? tl("protectedYes") : tl("protectedNo")}
      </p>
    </div>
  );
}

/**
 * Modal waktu pemesanan habis (gaya Loket): ilustrasi di atas, judul, deskripsi, satu tombol biru.
 * Tidak bisa ditutup lewat overlay / Escape; halaman di belakang `inert` (klik, Tab, screen reader) selama modal terbuka.
 * Dirender lewat portal langsung di <body> supaya semua elemen lain bisa ditandai inert. Tombol hanya bisa ditekan sekali.
 */
function TimeUpModal({ onRestart }: { onRestart: () => void }) {
  const tl = useTranslations("Checkout.layout");
  const reduce = useReducedMotionSafe();
  const btnRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const overlay = overlayRef.current;
    // semua anak <body> selain modal: tidak bisa diklik/difokus; scroll halaman dikunci
    const others = [...document.body.children].filter((c): c is HTMLElement => c !== overlay && c instanceof HTMLElement && !c.inert);
    others.forEach((c) => (c.inert = true));
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    btnRef.current?.focus();
    return () => {
      others.forEach((c) => (c.inert = false));
      document.body.style.overflow = overflow;
    };
  }, []);

  // hanya tampil di klien (waktu habis dihitung dari sessionStorage/server setelah mount)
  if (typeof document === "undefined") return null;
  const fade = reduce ? { duration: 0 } : { duration: 0.25, ease: "easeOut" as const };
  return createPortal(
    <motion.div
      ref={overlayRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={fade}
      className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-foreground/55 px-5 py-6 backdrop-blur-[2px]"
    >
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="co-timeup-title"
        aria-describedby="co-timeup-desc"
        initial={{ opacity: 0, scale: reduce ? 1 : 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={fade}
        className="w-full max-w-[540px] rounded-2xl bg-background px-5 pb-6 pt-5 text-center shadow-2xl shadow-foreground/20 sm:px-10 sm:pb-9 sm:pt-8"
      >
        <motion.div
          initial={{ opacity: 0, y: reduce ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduce ? { duration: 0 } : { duration: 0.3, delay: 0.08, ease: "easeOut" }}
          className="mx-auto w-full max-w-[400px]"
        >
          <Image
            src="/images/banner/waktu-habis-1.png"
            alt=""
            width={1536}
            height={1024}
            sizes="(min-width: 640px) 400px, 85vw"
            preload
            className="h-auto w-full object-contain"
          />
        </motion.div>
        <h2 id="co-timeup-title" className="mt-4 font-display text-[22px] font-bold leading-tight text-foreground sm:mt-5 sm:text-[26px]">
          {tl("expiredTitle")}
        </h2>
        <p id="co-timeup-desc" className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          {tl("expiredDesc")}
        </p>
        <button
          ref={btnRef}
          type="button"
          disabled={leaving}
          onClick={() => {
            if (leaving) return;
            setLeaving(true);
            onRestart();
          }}
          className="mt-6 h-[54px] w-full rounded-xl bg-info px-6 text-[15px] font-semibold text-info-foreground transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info/40 focus-visible:ring-offset-2 disabled:opacity-70 sm:mt-7 sm:w-auto sm:min-w-[320px]"
        >
          {tl("expiredCta")}
        </button>
      </motion.div>
    </motion.div>,
    document.body,
  );
}

function Agreement({
  checked,
  onChange,
  error,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-foreground/85">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-px h-4 w-4 shrink-0 cursor-pointer accent-info" />
        <span>{children}</span>
      </label>
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

/** Baris tiket di ringkasan: nama, harga satuan x jumlah, total baris, kursi/section dari peta. */
function OrderLines({
  entries,
  section,
  seats,
  lineTotal = false,
  when,
}: {
  entries: { cat: TicketCategory; qty: number }[];
  section: string | null;
  seats: SeatRef[] | null;
  /** true = kanan menampilkan total baris (sidebar); false = harga satuan (ringkasan melayang ala Loket) */
  lineTotal?: boolean;
  /** tanggal sesi di bawah nama kategori (sidebar Detail Pesanan) */
  when?: string;
}) {
  const tl = useTranslations("Checkout.layout");
  const ts = useTranslations("Checkout.summary");
  const tc = useTranslations("Checkout");
  const tv = useTranslations("Venue.seat");
  if (entries.length === 0) return <p className="mt-4 text-sm text-muted-foreground">{ts("empty")}</p>;
  return (
    <ul className="mt-4 space-y-3">
      {entries.map(({ cat, qty }) => (
        <li key={cat.id}>
          <div className="flex items-start justify-between gap-4 text-sm text-foreground">
            <span className="min-w-0 font-medium">{when ? tl("visitorHeading", { name: cat.name, date: when }).toUpperCase() : cat.name}</span>
            <span className="shrink-0 font-mono">{formatIDR(Number(cat.price) * (lineTotal ? qty : 1))}</span>
          </div>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{tl("lineQty", { price: formatIDR(Number(cat.price)), qty })}</p>
          {seats?.length ? (
            <ul className="mt-1 text-xs text-muted-foreground">
              {seats.map((s) => <li key={`${s.section}-${s.row}-${s.seat}`}>{tv("label", s)}</li>)}
            </ul>
          ) : section ? (
            <p className="mt-1 text-xs text-muted-foreground">{tc("pickedSection", { key: section })}</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Kartu ringkasan yang melayang di atas bar bawah (tombol "Lihat selengkapnya"). */
function SummaryPopover({
  entries,
  section,
  seats,
  totalTickets,
  totalPrice,
}: {
  entries: { cat: TicketCategory; qty: number }[];
  section: string | null;
  seats: SeatRef[] | null;
  totalTickets: number;
  totalPrice: number;
}) {
  const tl = useTranslations("Checkout.layout");
  return (
    <div
      id="co-summary"
      role="dialog"
      aria-label={tl("summaryTitle")}
      className="absolute bottom-full left-0 z-50 mb-3 w-[min(26rem,calc(100vw-2rem))] rounded-lg border border-border bg-background p-6 shadow-xl"
    >
      <h3 className="font-display text-lg font-semibold text-foreground">{tl("summaryTitle")}</h3>
      <OrderLines entries={entries} section={section} seats={seats} />
      <div className="my-4 h-px bg-border" />
      <div className="flex items-center justify-between gap-4 text-sm">
        <span className="text-muted-foreground">{tl("subtotal", { count: totalTickets })}</span>
        <span className="font-mono font-bold text-foreground">{formatIDR(totalPrice)}</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-4">
        <span className="text-sm font-semibold text-foreground">{tl("total")}</span>
        <span className="font-mono text-base font-bold text-foreground">{formatIDR(totalPrice)}</span>
      </div>
    </div>
  );
}
