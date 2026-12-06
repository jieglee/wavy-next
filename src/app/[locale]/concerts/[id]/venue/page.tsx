"use client";

import { use } from "react";
import VenuePicker from "@/components/venue/venue-picker";

// Pilih section di venue 3D, lalu lanjut ke checkout yang sudah ada.
export default function ConcertVenuePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <VenuePicker concertId={id} />;
}
