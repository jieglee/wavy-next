import { redirect } from "@/i18n/navigation";

// Beranda dasbor dihapus; /home (tautan & bookmark lama) diarahkan ke Tiket Saya, halaman awal dasbor customer.
export default async function HomeRedirect({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: "/tickets", locale });
}
