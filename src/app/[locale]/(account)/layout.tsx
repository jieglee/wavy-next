import { AccountShell } from "@/components/account/account-shell";

// Dasbor customer (/home, /tickets, /orders, /me, /settings): shell kaca macOS yang sama (DESIGN.md §2.6).
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
