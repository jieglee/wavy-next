import SplashWrapper from "@/components/splash-wrapper";
import LandingContent from "@/components/landing/landing-content";

// Landing untuk pengunjung: splash sekali, lalu isi landing yang sama dengan /home.
export default function Home() {
  return (
    <SplashWrapper>
      <LandingContent />
    </SplashWrapper>
  );
}
