import { BackstageShell } from "@/components/backstage/backstage-shell";

export default function BackstageLayout({ children }: { children: React.ReactNode }) {
  return <BackstageShell>{children}</BackstageShell>;
}
