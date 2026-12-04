import LandingContent from "@/components/landing/landing-content";

// Beranda setelah login: tampilan sama dengan landing (/), tanpa splash karena pengguna baru saja
// masuk lewat OTP. Bedanya ada di navbar (menu akun, tiket, logout) yang membaca sesi login.
export default function LoggedInHomePage() {
  return <LandingContent />;
}
