// Tipe menu Staff Backstage (wavy-backend src/modules/staff).
export type StaffAccount = {
  id: number;
  organizer_id: number;
  organizer_name: string;
  name: string;
  email: string;
  is_active: boolean;
  deactivated_at: string | null;
  created_at: string;
  created_by_admin: number | null;
  events: { id: number; title: string; date: string }[];
  scan_count: number;
};

export type EventStaff = {
  assigned: { id: number; name: string; email: string; is_active: boolean; assigned_at: string; scan_count: number }[];
  available: { id: number; name: string; email: string }[];
};
