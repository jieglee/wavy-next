"use client";

import { use } from "react";
import { EventWorkspace } from "@/components/backstage/event-workspace";

// Ruang kerja event: /backstage/events/[id]/* memakai satu fetch event bersama (context).
export default function EventWorkspaceLayout({ params, children }: { params: Promise<{ id: string }>; children: React.ReactNode }) {
  const { id } = use(params);
  return <EventWorkspace id={id}>{children}</EventWorkspace>;
}
