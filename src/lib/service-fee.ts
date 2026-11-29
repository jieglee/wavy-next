/**
 * Biaya layanan Wavy — satu sumber untuk landing /creator dan kalkulator /creator/pricing.
 *
 * Nilai mengikuti logika yang berlaku sekarang: backend menagih `harga × jumlah` tanpa potongan
 * (orders.total_price) dan detail order menampilkan "Biaya layanan Wavy: Gratis". Ubah di sini
 * bila kebijakan fee berubah; semua halaman ikut.
 */
export const WAVY_SERVICE_FEE = {
  /** persentase dari total penjualan (0.05 = 5%) */
  rate: 0,
  /** biaya minimum per event (Rupiah) */
  minimum: 0,
} as const;

/** Metode pembayaran yang aktif (Midtrans Snap), dikelompokkan seperti logo di footer. */
export const PAYMENT_METHOD_GROUPS = [
  { key: "qris", methods: ["QRIS"] },
  { key: "virtualAccount", methods: ["BCA"] },
  { key: "ewallet", methods: ["GoPay"] },
  { key: "card", methods: ["Visa", "Mastercard"] },
] as const;

export type FeeModel = "creator" | "customer";

export type FeeBreakdown = {
  /** harga tiket × jumlah (sebelum biaya layanan) */
  ticketSales: number;
  /** biaya layanan Wavy (sudah memperhitungkan minimum) */
  fee: number;
  /** total yang dibayar seluruh pembeli */
  buyerPays: number;
  /** estimasi yang diterima Event Creator */
  net: number;
  /** true bila biaya minimum yang dipakai */
  minimumApplied: boolean;
};

/**
 * - `creator`: biaya dipotong dari penjualan → pembeli bayar harga tiket, creator terima penjualan − biaya.
 * - `customer`: biaya ditambahkan ke harga tiket → pembeli bayar penjualan + biaya, creator terima penuh.
 */
export function calcServiceFee(ticketSales: number, model: FeeModel): FeeBreakdown {
  const pct = Math.round(ticketSales * WAVY_SERVICE_FEE.rate);
  const minimumApplied = ticketSales > 0 && WAVY_SERVICE_FEE.minimum > pct;
  const fee = ticketSales > 0 ? Math.max(pct, WAVY_SERVICE_FEE.minimum) : 0;
  return model === "creator"
    ? { ticketSales, fee, buyerPays: ticketSales, net: ticketSales - fee, minimumApplied }
    : { ticketSales, fee, buyerPays: ticketSales + fee, net: ticketSales, minimumApplied };
}

export const formatPercent = (rate: number) => `${(rate * 100).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`;
export const formatRupiah = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;
