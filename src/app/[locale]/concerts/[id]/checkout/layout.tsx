import CheckoutFlow from "@/components/checkout/checkout-flow";

// Satu alur checkout untuk Pilih Tiket (/checkout) dan Detail Pesanan (/checkout/details).
// Layout tidak dirender ulang saat berpindah di antara keduanya, jadi pilihan tiket, isi form, dan
// hitung mundur pemesanan tetap utuh; halaman di bawahnya hanya menentukan tampilan yang aktif.
export default async function CheckoutLayout({ children, params }: LayoutProps<"/[locale]/concerts/[id]/checkout">) {
  const { id } = await params;
  return (
    <>
      <CheckoutFlow concertId={id} />
      {children}
    </>
  );
}
