"use client";

import { MIDTRANS_ENABLED } from "@/lib/midtrans";
import { usePaymentConfig } from "@/lib/payment-config";
import { useEffect, useState, use, type ReactNode } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { Ticket, ChevronDown, ChevronLeft, AlertTriangle, Info } from "lucide-react";
import toast from "react-hot-toast";
import { useFormatter, useTranslations } from "next-intl";
import { OrderErrorAlert, type OrderSubmitError } from "@/components/checkout/order-error-alert";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { CheckoutHeader } from "@/components/checkout/checkout-header";
import { ApiError, apiGet, apiPost, getAuthToken, getAuthUser } from "@/lib/api";
import { checkoutErrors, formFieldFromApi, maskNik, messageKeyForApiField, normalizeWaNumber, type CheckoutInput } from "@/lib/checkout-schema";
import { useErrorMessage } from "@/lib/error-message";
import { formatIDR } from "@/lib/price";
import { cn } from "@/lib/utils";
import type { ConcertDetail, SalesStatus, TicketCategory } from "@/types/type";
import SalesBadge from "@/components/concerts/sales-badge";
import Footer from "@/components/landing/footer";
import ConcertSeatmap from "@/components/concerts/concert-seatmap";
import { useSalesText } from "@/hooks/use-sales-text";
import { EventArtwork } from "@/components/concerts/event-poster";
import type { SeatRef } from "@/lib/venue/api";
import { secondsLeft } from "@/lib/venue/seat-pick";

const MAX_TICKETS = 4;

type Holder = { fullName: string; idNumber: string };
type CheckoutProfile = { name: string; email: string; phone: string; id_number: string; birth_date: string | null; gender: string };
const emptyHolder: Holder = { fullName: "", idNumber: "" };

export default function ConcertCheckoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [concert, setConcert] = useState<ConcertDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [qtyMap, setQtyMap] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [dobDay, setDobDay] = useState("");
  const [dobMonth, setDobMonth] = useState("");
  const [dobYear, setDobYear] = useState("");
  const [gender, setGender] = useState<"" | "L" | "P">("");
  const [waConsent, setWaConsent] = useState<"Ya" | "Tidak">("Ya");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreeData, setAgreeData] = useState(false);
  // pemegang tiket ke-n; tiket 1 bisa memakai data pemesan
  const [holders, setHolders] = useState<Holder[]>([]);
  const [sameAsBuyer, setSameAsBuyer] = useState(true);
  const [saveProfile, setSaveProfile] = useState(false);
  const [prefillError, setPrefillError] = useState<string | null>(null);
  const [prefilled, setPrefilled] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [timeLeft, setTimeLeft] = useState(600);
  const [orderError, setOrderError] = useState<OrderSubmitError | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [loadNonce, setLoadNonce] = useState(0);
  const [summaryOpen, setSummaryOpen] = useState(false);
  // section yang dipilih di peta venue (hanya info tampilan; order tetap per kategori)
  const [section, setSection] = useState<string | null>(null);
  // kategori kursi bernomor: kursi yang ditahan di peta (pemegang ke-n = kursi ke-n) + batas waktu hold
  const [seats, setSeats] = useState<SeatRef[] | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const t = useTranslations("Checkout");
  const tv = useTranslations("Venue.seat");
  const format = useFormatter();
  const sales = useSalesText();
  const paymentMode = usePaymentConfig().data?.mode;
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
            setQtyMap(validQty);
            if (s.step === 2 || s.step === 3) setStep(s.step);
            if (typeof s.section === "string" && /^[A-Za-z0-9-]{1,20}$/.test(s.section)) setSection(s.section);
            const storedSeats = Array.isArray(s.seats)
              ? (s.seats as SeatRef[]).filter(
                  (x) => x && typeof x.section === "string" && Number.isInteger(x.row) && Number.isInteger(x.seat),
                )
              : [];
            if (storedSeats.length && storedSeats.length === total && typeof s.holdExpiresAt === "string") {
              setSeats(storedSeats);
              setHoldExpiresAt(s.holdExpiresAt);
            }
            // NIK tidak pernah disimpan di sessionStorage (privasi), jadi diisi ulang setelah muat ulang
            const f = s.form ?? {};
            if (f.fullName) setFullName(f.fullName);
            if (f.email) setEmail(f.email);
            if (f.phone) setPhone(f.phone);
            if (Array.isArray(s.holderNames)) setHolders(s.holderNames.map((n) => ({ fullName: String(n ?? ""), idNumber: "" })));
            if (typeof s.sameAsBuyer === "boolean") setSameAsBuyer(s.sameAsBuyer);
            if (f.dobDay) setDobDay(f.dobDay);
            if (f.dobMonth) setDobMonth(f.dobMonth);
            if (f.dobYear) setDobYear(f.dobYear);
            if (f.gender === "L" || f.gender === "P") setGender(f.gender);
            if (f.waConsent === "Ya" || f.waConsent === "Tidak") setWaConsent(f.waConsent);
          }
        }
      } catch { /* abaikan storage rusak */ }
      setLoading(false);
    })();
    // t stabil per locale; tidak perlu memicu fetch ulang
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, router, loadNonce]);

  useEffect(() => {
    if (step !== 2 && step !== 3) return;
    const timer = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [step]);

  // hold kursi: hitung mundur dari expires_at server; habis = kembali ke peta dengan pesan jelas
  useEffect(() => {
    if (!holdExpiresAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [holdExpiresAt]);
  const holdLeft = secondsLeft(holdExpiresAt, now);
  const holdOver = !!seats && holdLeft <= 0;
  useEffect(() => {
    if (!holdOver) return;
    try {
      const key = `wavy-checkout-${id}`;
      const prev = JSON.parse(sessionStorage.getItem(key) ?? "{}");
      sessionStorage.setItem(key, JSON.stringify({ ...prev, seats: null, holdExpiresAt: null, step: 1 }));
    } catch { /* abaikan */ }
    router.replace(`/concerts/${id}/venue?hold=expired`);
  }, [holdOver, id, router]);

  useEffect(() => {
    if (seats || (step !== 2 && step !== 3) || timeLeft > 0) return;
    const timer = setTimeout(() => {
      toast.error(t("timeUp"));
      setStep(1);
      setTimeLeft(600);
    }, 50);
    return () => clearTimeout(timer);
  }, [step, timeLeft, t, seats]);

  useEffect(() => {
    if (loading) return;
    try {
      sessionStorage.setItem(`wavy-checkout-${id}`, JSON.stringify({
        qtyMap, step, sameAsBuyer, section, seats, holdExpiresAt,
        form: { fullName, email, phone, dobDay, dobMonth, dobYear, gender, waConsent },
        holderNames: holders.map((h) => h.fullName),
      }));
    } catch { /* abaikan storage penuh */ }
  }, [loading, id, qtyMap, step, section, seats, holdExpiresAt, fullName, email, phone, dobDay, dobMonth, dobYear, gender, waConsent, holders, sameAsBuyer]);

  function dropStored() {
    try { sessionStorage.removeItem(`wavy-checkout-${id}`); } catch { /* abaikan */ }
  }

  const categories: TicketCategory[] = concert?.ticket_categories ?? [];

  const entries = categories
    .map((c) => ({ cat: c, qty: qtyMap[c.id] ?? 0 }))
    .filter((e) => e.qty > 0);

  const totalTickets = entries.reduce((s, e) => s + e.qty, 0);
  const totalPrice = entries.reduce((s, e) => s + Number(e.cat.price) * e.qty, 0);
  // satu entri per tiket; tiket 1 = data pemesan bila "sama dengan pemesan" dicentang
  const holderValues: Holder[] = Array.from({ length: totalTickets }, (_, i) =>
    i === 0 && sameAsBuyer ? { fullName, idNumber } : (holders[i] ?? emptyHolder)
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
  const shownLeft = seats ? holdLeft : timeLeft;
  const timer = `${String(Math.floor(shownLeft / 60)).padStart(2, "0")}:${String(shownLeft % 60).padStart(2, "0")}`;

  function scrollTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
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
      setPhone((v) => v || (p.phone ? `0${normalizeWaNumber(p.phone).slice(2)}` : ""));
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

  function goToPersonal() {
    if (salesBlocked || !checkSelection()) return;
    void prefillFromProfile();
    setTimeLeft(600);
    setStep(2);
    setSummaryOpen(false);
    scrollTop();
  }

  const formValues = (): CheckoutInput => ({
    fullName,
    email,
    phone,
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
    setFormErrors(errs);
    return res.data;
  }

  function handleLanjut() {
    if (!validatePersonal()) {
      toast.error(t("errors.completeForm"));
      return;
    }
    setStep(3);
    setSummaryOpen(false);
    scrollTop();
  }

  function setQty(catId: number, v: number) {
    // mengubah pilihan = kursi dari peta tidak berlaku lagi (hold di server habis sendiri)
    setSeats(null);
    setHoldExpiresAt(null);
    if (v <= 0) {
      setSection(null);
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
    if (salesBlocked || !checkSelection()) return;
    const data = validatePersonal();
    if (!data) {
      setStep(2);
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
        save_to_profile: saveProfile,
        ...(seats ? { seats } : {}),
      });
      dropStored();
      toast.success(t("created", { count: 1 }));
      // mode simulasi: langsung ke halaman bayar demo; mode midtrans: detail pesanan (tombol Snap)
      router.push(paymentMode === "simulation" ? `/orders/${order.id}/pay` : `/orders/${order.id}`);
    } catch (err: unknown) {
      // server menolak field tertentu (aturan sama dengan klien): kembali ke form, error inline di field itu
      const field = err instanceof ApiError && err.code === "VALIDATION_ERROR" ? err.details.field : undefined;
      if (err instanceof ApiError && (err.code === "SEAT_HOLD_EXPIRED" || err.code === "SEAT_TAKEN" || err.code === "SEATS_REQUIRED")) {
        // kursi tidak lagi ditahan: pilih ulang di peta (pesan tampil di peta)
        setSeats(null);
        setHoldExpiresAt(null);
        router.replace(`/concerts/${id}/venue?hold=expired`);
      } else if (typeof field === "string") {
        setFormErrors({ [formFieldFromApi(field)]: t(`errors.${messageKeyForApiField(field)}` as never) });
        setStep(2);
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
    setStep(1);
    scrollTop();
  }

  if (loading || !concert) {
    return (
      <div className="min-h-screen bg-surface">
        <CheckoutHeader step={step} />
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
  const inputCls = (bad?: string) =>
    cn(
      "w-full rounded-lg border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-ring/25",
      bad ? "border-destructive" : "border-input"
    );
  const labelCls = "mb-1.5 block font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground";
  const errCls = "mt-1 text-xs text-destructive";
  const hintCls = "mt-1 text-[11px] text-muted-foreground";
  const req = <span className="text-destructive" aria-hidden> *</span>;
  const months = Array.from({ length: 12 }, (_, i) => format.dateTime(new Date(2000, i, 1), { month: "long" }));

  // aksi utama per langkah — dipakai ringkasan desktop & bar bawah mobile
  const primary =
    step === 1
      ? { label: t("cta.order"), onClick: goToPersonal, disabled: salesBlocked || totalTickets === 0 || submitting }
      : step === 2
        ? { label: t("cta.next"), onClick: handleLanjut, disabled: salesBlocked || submitting || !agreeTerms || !agreeData }
        : { label: submitting ? t("cta.processing") : t("cta.createOrder"), onClick: handlePesan, disabled: salesBlocked || submitting || !agreeTerms || !agreeData };
  const back = step === 1 ? null : () => { setStep(step === 3 ? 2 : 1); scrollTop(); };

  const summaryBody = (
    <OrderSummaryBody
      title={concert.title}
      when={eventWhen}
      venue={concert.venue}
      entries={entries}
      section={section}
      seats={seats}
      totalTickets={totalTickets}
      totalPrice={totalPrice}
      detailed={step === 3}
    />
  );

  return (
    <div className="min-h-screen bg-surface">
      <CheckoutHeader step={step} />

      <main className="mx-auto max-w-[1280px] px-4 pb-40 pt-4 sm:px-6 lg:pb-12">
        {/* Banner + judul */}
        <div className="overflow-hidden rounded-xl border border-border bg-background">
          <div className="relative h-[120px] w-full overflow-hidden sm:h-[180px]">
            {/* strip lebar +-4:1: banner diutamakan, gambar yang tidak pas tampil utuh di atas latar blur */}
            <EventArtwork poster={concert.poster_url} banner={concert.banner_url} title={concert.title} size="lg" loading="eager" ratio={4} />
          </div>
        </div>
        <h1 className="mt-4 font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">{concert.title}</h1>
        <p className="mt-1 font-mono text-xs text-muted-foreground">
          {eventWhen} · {concert.venue}
        </p>

        {salesBlocked && concert.sales_status !== "open" && (
          <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <p className="text-sm font-semibold leading-relaxed text-destructive">
              {sales.notOpen(concert.sales_status, concert.sales_start_at)}
            </p>
          </div>
        )}

        {/* Column grid (DESIGN §4): form 8 kolom + ringkasan sticky 4 kolom */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-4 lg:col-span-8">
            {(step === 2 || step === 3) && (
              <div
                role="timer"
                aria-label={t("timerLabel")}
                className="flex items-center justify-between gap-3 rounded-xl bg-info-subtle px-4 py-2.5 text-sm text-foreground"
              >
                <span className="font-medium">{seats ? t("seatHoldLabel") : t("timerLabel")}</span>
                <span className={cn("font-mono text-base font-bold", shownLeft < 60 ? "text-destructive" : "text-info")}>{timer}</span>
              </div>
            )}

            {step === 1 && (
              <>
                {concert.seatmap?.images?.length ? (
                  <div className="overflow-hidden rounded-xl border border-border bg-background p-4 sm:p-5">
                    <ConcertSeatmap seatmap={concert.seatmap} />
                  </div>
                ) : null}

                <section className="rounded-xl border border-border bg-background p-4 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="font-display text-lg font-bold text-foreground">{t("categoriesTitle")}</h2>
                    {concert.venue_template && (
                      <Link href={`/concerts/${id}/venue`} className="text-xs font-semibold text-primary hover:underline">
                        {t("venueMap")}
                      </Link>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{t("oneCategoryHint")}</p>

                  {soldOutCount > 0 && (
                    <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/5 px-3.5 py-3">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                      <p className="text-xs leading-relaxed text-warning">{t("soldOutWarning", { count: soldOutCount })}</p>
                    </div>
                  )}

                  {categories.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                      {t("noCategories")}
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {categories.map((cat) => {
                        const price = Number(cat.price);
                        const soldOut = cat.remaining !== undefined && cat.remaining <= 0;
                        // v3: tiap kategori punya periode sendiri; selain "open" tidak bisa dipilih (POST /orders juga menolak)
                        const catStatus: SalesStatus = soldOut ? "sold_out" : (cat.sales_status ?? "open");
                        const notOnSale = !soldOut && catStatus !== "open";
                        const period = sales.window(cat.sales_start_at ?? null, cat.sales_end_at ?? null);
                        const qty = qtyMap[cat.id] ?? 0;
                        return (
                          <div
                            key={cat.id}
                            className={cn(
                              "relative overflow-hidden rounded-xl border bg-background",
                              soldOut ? "border-destructive/30" : qty > 0 ? "border-primary" : "border-border"
                            )}
                          >
                            {soldOut && <div className="absolute inset-x-0 top-0 h-1 bg-destructive" />}
                            <div className="px-4 py-3.5 sm:px-5">
                              <p className={cn("flex items-center gap-1.5 text-sm font-bold", soldOut ? "text-muted-foreground/70" : "text-foreground")}>
                                {soldOut && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-destructive" />}
                                {cat.name}
                              </p>
                              <p className="mt-1 text-xs leading-snug text-muted-foreground">{t("priceNote")}</p>
                              {period && <p className="mt-1 font-mono text-[11px] text-muted-foreground">{t("categoryPeriod", { period })}</p>}
                              {soldOut && (
                                <p className="mt-2 text-[11px] font-semibold text-destructive">{t("soldOutCategory")}</p>
                              )}
                            </div>
                            <div
                              className={cn(
                                "flex items-center justify-between gap-3 border-t border-dashed px-4 py-3 sm:px-5",
                                soldOut ? "border-destructive/30 bg-destructive/5" : "border-border bg-surface"
                              )}
                            >
                              <span className={cn("font-mono text-sm font-bold", soldOut ? "text-muted-foreground/70 line-through" : "text-foreground")}>
                                {formatIDR(price)}
                              </span>
                              {soldOut ? (
                                <span className="inline-flex items-center rounded-full bg-destructive/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-destructive">
                                  {t("soldOutBadge")}
                                </span>
                              ) : notOnSale ? (
                                <SalesBadge status={catStatus} />
                              ) : cat.selection_mode === "seat" ? (
                                qty > 0 && seats ? (
                                  <span className="font-mono text-sm font-semibold text-foreground">{t("seatCount", { count: qty })}</span>
                                ) : (
                                  <Link href={`/concerts/${id}/venue`} className="rounded-lg border border-primary px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10">
                                    {t("pickSeats")}
                                  </Link>
                                )
                              ) : (
                                <div className="relative">
                                  <select
                                    value={qty}
                                    disabled={salesBlocked}
                                    aria-label={t("quantityFor", { name: cat.name })}
                                    onChange={(e) => setQty(cat.id, Number(e.target.value))}
                                    className="min-w-[72px] appearance-none rounded-lg border border-input bg-background px-3 py-1.5 pr-7 text-center font-mono text-sm font-semibold text-foreground outline-none focus:border-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                                  >
                                    {Array.from({ length: MAX_TICKETS + 1 }, (_, n) => (
                                      <option key={n} value={n}>{n}</option>
                                    ))}
                                  </select>
                                  <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/70" />
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            )}

            {step === 2 && (
              <>
                <section className="rounded-xl border border-border bg-background p-4 sm:p-6">
                  <h2 className="font-display text-lg font-bold text-foreground">{t("form.title")}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">{t("form.buyerHint")}</p>
                  {prefillError && (
                    <p role="alert" className="mt-3 text-xs font-semibold text-destructive">
                      {t("form.prefillFailed", { reason: prefillError })}
                    </p>
                  )}
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="co-name" className={labelCls}>{t("form.fullName")}{req}</label>
                      <input id="co-name" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls(formErrors.fullName)} placeholder={t("form.fullNamePlaceholder")} autoComplete="name" aria-invalid={!!formErrors.fullName} aria-describedby={formErrors.fullName ? "co-name-err" : undefined} />
                      {formErrors.fullName && <p id="co-name-err" className={errCls}>{formErrors.fullName}</p>}
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="co-email" className={labelCls}>{t("form.email")}{req}</label>
                      <input id="co-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls(formErrors.email)} placeholder={t("form.emailPlaceholder")} autoComplete="email" aria-invalid={!!formErrors.email} aria-describedby={formErrors.email ? "co-email-err" : undefined} />
                      {formErrors.email && <p id="co-email-err" className={errCls}>{formErrors.email}</p>}
                    </div>
                    <div>
                      <label htmlFor="co-phone" className={labelCls}>{t("form.phone")}{req}</label>
                      <input id="co-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={cn(inputCls(formErrors.phone), "font-mono")} placeholder={t("form.phonePlaceholder")} autoComplete="tel" aria-invalid={!!formErrors.phone} aria-describedby="co-phone-hint" />
                      {formErrors.phone ? <p id="co-phone-hint" className={errCls}>{formErrors.phone}</p> : <p id="co-phone-hint" className={hintCls}>{t("form.phoneHint")}</p>}
                    </div>
                    <div>
                      <label htmlFor="co-id" className={labelCls}>{t("form.idNumber")}{req}</label>
                      <input id="co-id" inputMode="numeric" maxLength={20} value={idNumber} onChange={(e) => setIdNumber(e.target.value.replace(/[^\d\s]/g, ""))} className={cn(inputCls(formErrors.idNumber), "font-mono")} placeholder={t("form.idNumberPlaceholder")} autoComplete="off" aria-invalid={!!formErrors.idNumber} aria-describedby="co-id-hint" />
                      {formErrors.idNumber ? <p id="co-id-hint" className={errCls}>{formErrors.idNumber}</p> : <p id="co-id-hint" className={hintCls}>{t("form.idNumberHint")}</p>}
                    </div>
                    <fieldset className="sm:col-span-2">
                      <legend className={labelCls}>{t("form.dob")}{req}</legend>
                      <div className="flex gap-2">
                        <input inputMode="numeric" maxLength={2} aria-label={t("form.dobDay")} value={dobDay} onChange={(e) => setDobDay(e.target.value.replace(/\D/g, ""))} className={cn(inputCls(formErrors.dob), "w-16 min-w-0 shrink-0 text-center font-mono")} placeholder={t("form.dobDayPlaceholder")} />
                        <div className="relative min-w-0 flex-1">
                          <select
                            value={dobMonth}
                            aria-label={t("form.dobMonth")}
                            onChange={(e) => setDobMonth(e.target.value)}
                            className={cn(inputCls(formErrors.dob), "appearance-none pr-8", !dobMonth && "text-muted-foreground/70")}
                          >
                            <option value="" disabled>{t("form.dobMonthPlaceholder")}</option>
                            {months.map((m, i) => (
                              <option key={i} value={i + 1}>{m}</option>
                            ))}
                          </select>
                          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
                        </div>
                        <input inputMode="numeric" maxLength={4} aria-label={t("form.dobYear")} value={dobYear} onChange={(e) => setDobYear(e.target.value.replace(/\D/g, ""))} className={cn(inputCls(formErrors.dob), "w-20 min-w-0 shrink-0 text-center font-mono sm:w-24")} placeholder={t("form.dobYearPlaceholder")} />
                      </div>
                      {formErrors.dob && <p className={errCls}>{formErrors.dob}</p>}
                    </fieldset>
                    <fieldset>
                      <legend className={labelCls}>{t("form.gender")}{req}</legend>
                      <div className="space-y-2">
                        {(["L", "P"] as const).map((g) => (
                          <label key={g} className="flex cursor-pointer items-center gap-2 text-sm text-foreground/85">
                            <input type="radio" name="gender" checked={gender === g} onChange={() => setGender(g)} className="h-4 w-4 accent-primary" />
                            {g === "L" ? t("form.male") : t("form.female")}
                          </label>
                        ))}
                      </div>
                      {formErrors.gender && <p className={errCls}>{formErrors.gender}</p>}
                    </fieldset>
                    <fieldset>
                      <legend className="text-xs font-semibold leading-relaxed text-foreground/85">{t("form.waConsent")}</legend>
                      <div className="mt-2 space-y-2">
                        {(["Ya", "Tidak"] as const).map((v) => (
                          <label key={v} className="flex cursor-pointer items-center gap-2 text-sm text-foreground/85">
                            <input type="radio" name="wa" checked={waConsent === v} onChange={() => setWaConsent(v)} className="h-4 w-4 accent-primary" />
                            {v === "Ya" ? t("form.yes") : t("form.no")}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-foreground/85 sm:col-span-2">
                      <input type="checkbox" checked={saveProfile} onChange={(e) => setSaveProfile(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-primary" />
                      <span>{t("form.saveProfile")}</span>
                    </label>
                  </div>
                </section>

                <section className="rounded-xl border border-border bg-background p-4 sm:p-6">
                  <h2 className="font-display text-lg font-bold text-foreground">{t("holders.title")}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">{t("holders.hint")}</p>
                  <div className="mt-4 space-y-3">
                    {holderValues.map((h, i) => {
                      const linked = i === 0 && sameAsBuyer;
                      const nameErr = formErrors[`holders.${i}.fullName`];
                      const nikErr = formErrors[`holders.${i}.idNumber`];
                      return (
                        <fieldset key={i} className="rounded-lg border border-border bg-surface p-3.5 sm:p-4">
                          <legend className="sr-only">{t("holders.ticket", { n: i + 1 })}</legend>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                              <Ticket className="h-4 w-4 text-primary" />
                              {t("holders.ticket", { n: i + 1 })}
                              {entries[0] && <span className="font-mono text-[11px] font-medium text-muted-foreground">· {entries[0].cat.name}</span>}
                              {seats?.[i] && <span className="font-mono text-[11px] font-medium text-primary">· {tv("label", seats[i])}</span>}
                            </p>
                            {i === 0 && (
                              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground/85">
                                <input type="checkbox" checked={sameAsBuyer} onChange={(e) => setSameAsBuyer(e.target.checked)} className="h-4 w-4 accent-primary" />
                                {t("holders.sameAsBuyer")}
                              </label>
                            )}
                          </div>
                          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label htmlFor={`co-h${i}-name`} className={labelCls}>{t("form.fullName")}{req}</label>
                              <input id={`co-h${i}-name`} value={h.fullName} disabled={linked} onChange={(e) => setHolder(i, { fullName: e.target.value })} className={cn(inputCls(nameErr), "disabled:bg-muted disabled:text-muted-foreground")} placeholder={t("form.fullNamePlaceholder")} autoComplete="off" aria-invalid={!!nameErr} />
                              {nameErr && <p className={errCls}>{nameErr}</p>}
                            </div>
                            <div>
                              <label htmlFor={`co-h${i}-id`} className={labelCls}>{t("form.idNumber")}{req}</label>
                              <input id={`co-h${i}-id`} inputMode="numeric" maxLength={20} value={h.idNumber} disabled={linked} onChange={(e) => setHolder(i, { idNumber: e.target.value.replace(/[^\d\s]/g, "") })} className={cn(inputCls(nikErr), "font-mono disabled:bg-muted disabled:text-muted-foreground")} placeholder={t("form.idNumberPlaceholder")} autoComplete="off" aria-invalid={!!nikErr} />
                              {nikErr && <p className={errCls}>{nikErr}</p>}
                            </div>
                          </div>
                        </fieldset>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-3 rounded-xl border border-border bg-background p-4 sm:p-6">
                  <h2 className="font-display text-base font-bold text-foreground">{t("form.agreementsTitle")}</h2>
                  <Agreement checked={agreeTerms} onChange={setAgreeTerms} error={formErrors.agreeTerms}>
                    {t.rich("form.agreeTerms", {
                      link: (c) => <Link href="/terms" target="_blank" className="font-semibold text-primary hover:underline">{c}</Link>,
                      privacy: (c) => <Link href="/privacy" target="_blank" className="font-semibold text-primary hover:underline">{c}</Link>,
                    })}
                  </Agreement>
                  <Agreement checked={agreeData} onChange={setAgreeData} error={formErrors.agreeData}>
                    {t.rich("form.agreeData", { link: (c) => <Link href="/privacy" target="_blank" className="font-semibold text-primary hover:underline">{c}</Link> })}
                  </Agreement>
                  {(!agreeTerms || !agreeData) && <p className={hintCls}>{t("form.agreeRequired")}</p>}
                </section>
              </>
            )}

            {step === 3 && (
              <section className="space-y-4 rounded-xl border border-border bg-background p-4 sm:p-6">
                <h2 className="font-display text-lg font-bold text-foreground">{t("confirm.title")}</h2>
                <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div className="min-w-0">
                    <dt className={labelCls}>{t("confirm.name")}</dt>
                    <dd className="truncate text-foreground">{fullName.trim()}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className={labelCls}>{t("form.email")}</dt>
                    <dd className="truncate text-foreground">{email}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className={labelCls}>{t("form.phone")}</dt>
                    <dd className="font-mono text-foreground">+{normalizeWaNumber(phone)}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className={labelCls}>{t("form.idNumber")}</dt>
                    <dd className="truncate font-mono text-foreground">{maskNik(idNumber.replace(/\s/g, ""))}</dd>
                  </div>
                </dl>
                <div>
                  <h3 className={labelCls}>{t("holders.title")}</h3>
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {holderValues.map((h, i) => (
                      <li key={i} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 px-3.5 py-2.5 text-sm">
                        <span className="min-w-0 truncate text-foreground">
                          <span className="font-mono text-xs text-muted-foreground">{t("holders.ticket", { n: i + 1 })} · </span>
                          {h.fullName.trim()}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">{maskNik(h.idNumber.replace(/\s/g, ""))}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface px-4 py-3">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <p className="text-sm leading-relaxed text-foreground/85">{paymentMode === "simulation" ? t("paymentNoticeDemo") : MIDTRANS_ENABLED ? t("paymentNotice") : t("paymentNoticeManual")}</p>
                </div>
                {orderError && (
                  <OrderErrorAlert value={orderError} concertId={id} onRetry={handlePesan} onReselect={handleReselect} />
                )}
              </section>
            )}
          </div>

          {/* Ringkasan order — sticky di desktop */}
          <aside className="hidden lg:col-span-4 lg:block">
            <div className="sticky top-[72px] rounded-xl border border-border bg-background p-5">
              <h2 className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{t("summary.title")}</h2>
              <div className="mt-3">{summaryBody}</div>
              <SummaryActions primary={primary} back={back} />
              {step === 1 && <p className="mt-2 text-center text-[11px] leading-snug text-muted-foreground">{t("termsHint")}</p>}
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile: ringkasan jadi bar bawah yang bisa dibuka */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
        {summaryOpen && (
          <div id="co-summary" className="max-h-[55vh] overflow-y-auto border-b border-border px-4 py-4">
            {summaryBody}
          </div>
        )}
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => setSummaryOpen((v) => !v)}
            aria-expanded={summaryOpen}
            aria-controls="co-summary"
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
                {t("summary.total", { count: totalTickets })}
              </p>
              <p className="truncate font-mono text-lg font-bold leading-tight text-foreground">{formatIDR(totalPrice)}</p>
            </div>
            <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200", !summaryOpen && "rotate-180")} />
            <span className="sr-only">{summaryOpen ? t("summary.hide") : t("summary.show")}</span>
          </button>
          {back && (
            <button
              type="button"
              onClick={back}
              aria-label={t("cta.back")}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border text-foreground/85"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={primary.onClick}
            disabled={primary.disabled}
            className="h-11 shrink-0 rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-muted-foreground/70"
          >
            {primary.label}
          </button>
        </div>
      </div>

      <Footer />
    </div>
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
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-primary" />
        <span>{children}</span>
      </label>
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

function OrderSummaryBody({
  title,
  when,
  venue,
  entries,
  section,
  seats,
  totalTickets,
  totalPrice,
  detailed,
}: {
  title: string;
  when: string;
  venue: string;
  entries: { cat: TicketCategory; qty: number }[];
  section: string | null;
  seats: SeatRef[] | null;
  totalTickets: number;
  totalPrice: number;
  detailed: boolean;
}) {
  const t = useTranslations("Checkout.summary");
  const tc = useTranslations("Checkout");
  const tv = useTranslations("Venue.seat");
  return (
    <div>
      <p className="text-sm font-bold leading-snug text-foreground">{title}</p>
      <p className="mt-1 font-mono text-[11px] text-muted-foreground">{when}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{venue}</p>
      <div className="my-3 h-px bg-border" />
      {entries.length === 0 ? (
        <div className="flex items-start gap-2.5">
          <Ticket className="h-5 w-5 shrink-0 text-primary" />
          <p className="text-sm leading-snug text-muted-foreground">{t("empty")}</p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {entries.map(({ cat, qty }) => (
            <li key={cat.id} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
              <Ticket className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-tight text-foreground">{cat.name}</p>
                {seats?.length ? (
                  <ul className="mt-0.5 text-xs text-muted-foreground">
                    {seats.map((s) => <li key={`${s.section}-${s.row}-${s.seat}`}>{tv("label", s)}</li>)}
                  </ul>
                ) : section && <p className="mt-0.5 text-xs text-muted-foreground">{tc("pickedSection", { key: section })}</p>}
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                  {t("line", { qty, price: formatIDR(Number(cat.price)) })}
                </p>
              </div>
              {detailed && <span className="font-mono text-xs font-semibold text-foreground">{formatIDR(Number(cat.price) * qty)}</span>}
            </li>
          ))}
        </ul>
      )}
      <div className="my-3 border-t border-dashed border-border" />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">{t("total", { count: totalTickets })}</span>
        <span className="font-mono text-base font-bold text-foreground">{formatIDR(totalPrice)}</span>
      </div>
    </div>
  );
}

function SummaryActions({
  primary,
  back,
}: {
  primary: { label: string; onClick: () => void; disabled: boolean };
  back: (() => void) | null;
}) {
  const t = useTranslations("Checkout.cta");
  return (
    <div className="mt-4 flex gap-2">
      {back && (
        <button
          type="button"
          onClick={back}
          className="rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground/85 transition hover:bg-surface"
        >
          {t("back")}
        </button>
      )}
      <button
        type="button"
        onClick={primary.onClick}
        disabled={primary.disabled}
        className="flex-1 rounded-lg bg-primary py-3 text-sm font-bold text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-muted-foreground/70 disabled:hover:brightness-100"
      >
        {primary.label}
      </button>
    </div>
  );
}
