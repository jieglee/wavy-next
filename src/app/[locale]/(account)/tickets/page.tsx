"use client";

import { useEffect, useState } from "react";
import { Ticket as TicketIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { apiGet, getAuthToken } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";
import { useAuthToken } from "@/hooks/use-auth-session";
import { AsyncContent, EmptyState } from "@/components/states/async-states";
import { TicketStub } from "@/components/tickets/ticket-stub";
import { TransferDialog } from "@/components/tickets/transfer-dialog";
import { AccountPageHeader } from "@/components/account/page-header";
import { staggerChild, staggerParent } from "@/components/account/account-ui";
import { motion } from "motion/react";
import type { Ticket } from "@/types/type";

// Tiket saya (DESIGN §4 Modular, shell dasbor §2.6): kartu tiket fisik, 3 -> 2 -> 1 kolom. Logika tidak berubah.
export default function TicketsPage() {
  const router = useRouter();
  const t = useTranslations("Tickets");
  const authed = !!useAuthToken();
  const tickets = useApiResource(authed ? "tickets" : null, () => apiGet<Ticket[]>("/tickets"));
  const [transfer, setTransfer] = useState<Ticket | null>(null);

  useEffect(() => {
    if (!getAuthToken()) router.push("/auth/login");
  }, [router]);

  return (
    <div>
      <section>
        <AccountPageHeader title={t("title")} subtitle={t("subtitle")} />

        <AsyncContent
          resource={tickets}
          loadingRows={3}
          empty={
            <EmptyState
              icon={<TicketIcon className="h-10 w-10" />}
              title={t("emptyTitle")}
              description={t("emptyDescription")}
              action={
                <Link href="/concerts" className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:brightness-110">
                  {t("browse")}
                </Link>
              }
            />
          }
        >
          {(list) => (
            <motion.div
              variants={staggerParent}
              initial="hidden"
              animate="show"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3"
            >
              {list.map((ticket) => (
                <motion.div key={ticket.id} variants={staggerChild}>
                  <TicketStub ticket={ticket} onTransfer={setTransfer} />
                </motion.div>
              ))}
            </motion.div>
          )}
        </AsyncContent>
      </section>

      {transfer && (
        <TransferDialog
          ticket={transfer}
          onClose={() => setTransfer(null)}
          onTransferred={(done) => {
            tickets.mutate((prev) => prev.filter((x) => x.id !== done.id));
            setTransfer(null);
          }}
        />
      )}
    </div>
  );
}
