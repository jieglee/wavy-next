"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export type OrganizerStatus = "pending" | "active" | "rejected" | "suspended";
export type Organizer = {
  id: number;
  name: string;
  email: string;
  status: OrganizerStatus;
  is_official: boolean;
  whatsapp: string;
  event_types: string;
  social_link: string;
  email_verified_at: string | null;
  reviewed_at: string | null;
  reviewed_by_name: string | null;
  rejection_reason: string;
  suspended_at: string | null;
  suspension_reason: string;
  created_at: string;
  event_count: number;
  staff_count: number;
};

const tone: Record<OrganizerStatus, string> = {
  pending: "bg-warning/10 text-warning",
  active: "bg-success/10 text-success",
  rejected: "bg-destructive/10 text-destructive",
  suspended: "bg-destructive/10 text-destructive",
};

export function OrganizerStatusBadge({ status }: { status: OrganizerStatus }) {
  const t = useTranslations("Backstage.organizers.status");
  return (
    <span className={cn("inline-flex shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-widest", tone[status])}>
      {t(status)}
    </span>
  );
}

