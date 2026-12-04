import { AccountShell } from "@/components/account/account-shell";

// Dasbor customer (/home, /tickets, /orders, /notifications, /me): sidebar + topbar yang sama.
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
