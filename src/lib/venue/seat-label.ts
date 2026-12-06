// Section / Baris / Kursi dari baris API (tiket, pemegang order, hasil scan). null = bukan kategori kursi bernomor.
export function seatLabelArgs(x: {
  seat_section?: string | null;
  seat_row?: number | null;
  seat_number?: number | null;
}) {
  if (!x.seat_section || x.seat_row == null || x.seat_number == null) return null;
  return { section: x.seat_section, row: x.seat_row, seat: x.seat_number };
}
