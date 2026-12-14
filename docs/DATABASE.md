# Wavy — Database (skema v3)

> Sumber kebenaran: `wavy-backend/db/migrations/*.sql` — `001_init.sql` (v2) + `002_roles_v3.sql` (v3: 4 role).
> Dokumen ini ringkasan untuk dibaca; kalau berbeda, file migration yang benar. Postgres (NeonDB di produksi,
> Postgres lokal `*_test` untuk test & e2e).


## 0. Perubahan v3 (`002_roles_v3.sql`, PLAN-v3 §1)

```mermaid
erDiagram
  admins ||--o{ organizers : "reviewed_by"
  organizers ||--o{ events : "memiliki"
  organizers ||--o{ artists : "memiliki"
  organizers ||--o{ staff : "mempekerjakan"
  artists ||--o{ events : "headliner (komposit organizer)"
  artists ||--o{ event_lineup : "tampil"
  events ||--o{ event_lineup : "line up"
  events ||--o{ event_images : "galeri"
  events ||--o{ ticket_categories : "punya"
  events ||--o{ event_staff : "penugasan"
  staff ||--o{ event_staff : "bertugas"
  events ||--o{ orders : "untuk"
  orders ||--o{ tickets : "menerbitkan"
  organizers ||--o{ orders : "verified_by_organizer"
  staff ||--o{ tickets : "scanned_by_staff"
  organizers ||--o{ tickets : "scanned_by_organizer"
  admins ||--o{ tickets : "scanned_by_admin"
  tickets ||--o{ scan_conflicts : "scan ganda"
  events ||--o{ scan_conflicts : "di event"
  staff ||--o{ scan_conflicts : "oleh"

  organizers {
    bigint id PK
    text name
    text email UK
    text password "NULL hanya Wavy Official"
    text status "pending | active | rejected | suspended"
    boolean is_official "maks satu"
    text whatsapp
    text event_types
    text social_link
    timestamptz email_verified_at
    timestamptz reviewed_at
    bigint reviewed_by FK
    text rejection_reason
    timestamptz suspended_at
    text suspension_reason
  }
  staff {
    bigint id PK
    bigint organizer_id FK
    text name
    text email UK
    text password
    boolean is_active
    timestamptz deactivated_at
    bigint created_by_admin FK
  }
  event_staff {
    bigint id PK
    bigint event_id FK "komposit (event_id, organizer_id)"
    bigint staff_id FK "komposit (staff_id, organizer_id)"
    bigint organizer_id
    timestamptz assigned_at
    timestamptz revoked_at
  }
  event_images {
    bigint id PK
    bigint event_id FK
    text url
    integer sort_order
  }
  event_lineup {
    bigint id PK
    bigint event_id FK
    bigint artist_id FK
    bigint organizer_id
    integer sort_order
  }
  ticket_categories {
    timestamptz sales_start_at "NULL = ikut event"
    timestamptz sales_end_at "NULL = ikut event"
    boolean is_active
  }
  tickets {
    text code UK "12 karakter (Input kode)"
    text qr_code UK "WV1 Ed25519"
    timestamptz scanned_at
    bigint scanned_by_admin FK
    bigint scanned_by_organizer FK
    bigint scanned_by_staff FK
    text scanned_device
    uuid scan_client_id UK
  }
  scan_conflicts {
    bigint id PK
    bigint ticket_id FK
    text ticket_code
    bigint event_id FK
    bigint scanned_by_staff FK
    uuid client_scan_id UK
    text device_id
    timestamptz scanned_at
    timestamptz received_at
    text reason
  }
```

| Tabel / kolom | Constraint utama |
|---|---|
| `organizers` | email UNIQUE; `status` CHECK; password wajib kecuali `is_official`; satu baris `is_official` (unique index parsial); ditolak wajib alasan; suspended ⇔ `suspended_at`; aktif wajib email terverifikasi. Baris **Wavy Official** dibuat migration |
| `events.organizer_id`, `artists.organizer_id` | NOT NULL FK; `UNIQUE (id, organizer_id)`; **FK komposit `(artist_id, organizer_id)`** → headliner milik EO yang sama |
| `events.terms` | `jsonb` array `[{title, items[]}]` (menggantikan `terms_conditions`; API tetap mengirim `terms_conditions` HTML) |
| `event_images` | menggantikan `events.gallery`; URL http(s); `UNIQUE (event_id, sort_order)` deferrable |
| `event_lineup` | FK komposit ke event & artis lewat `organizer_id`; `UNIQUE (event_id, artist_id)` |
| `ticket_categories` | `sales_start_at`/`sales_end_at` (end > start), `is_active` |
| `staff`, `event_staff` | `is_active = (deactivated_at IS NULL)`; FK komposit menjamin staff hanya ditugaskan ke event EO-nya; satu penugasan aktif per pasangan; dicabut = `revoked_at` |
| `orders.verified_by_organizer` | `num_nonnulls(verified_by, verified_by_organizer) <= 1` |
| `tickets` | `code` UNIQUE + format; `is_scanned = (scanned_at IS NOT NULL)`; maksimal satu pencatat scan; `scan_client_id` UNIQUE (idempotensi sinkron) |
| `scan_conflicts` | `reason IN (already_scanned, lost_first_scan, revoked, not_assigned, staff_inactive, wrong_event)`; `client_scan_id` UNIQUE |
| `otp_codes.purpose` | `customer_login` / `organizer_verify` — kode verifikasi EO tidak bisa dipakai masuk sebagai pelanggan |

Aturan yang menyentuh DB di v3: status penjualan per kategori (irisan periode), kepemilikan (FK komposit + filter service),
sinkron scan `first-scan-wins` dengan `FOR UPDATE` tiket, dan pencatat scan per role. Detail: PRD §4.

Script: `db-reset.ts` (organizers berisi tepat Wavy Official setelah reset), **`seed-demo-v3.ts`** (data fiktif 4 role,
`--confirm=<nama-db>`, kata sandi demo hanya dicetak), `gen-ticket-key.ts` (kunci Ed25519). `seed-demo-v2.ts` dihapus.

---

## 1. Prinsip

- Tanpa ORM. SQL mentah lewat postgres-js; skema dibangun dari file migration bernomor, dicatat di `schema_migrations`.
- File migration yang sudah di-merge **tidak pernah diedit**. Perubahan = file baru `002_...sql`, `003_...sql`.
- Id: `bigint GENERATED BY DEFAULT AS IDENTITY`. Waktu: `timestamptz` (kecuali `otp_codes.expires_at`, `timestamp` yang dibandingkan dengan `LOCALTIMESTAMP`).
- Semua relasi pakai **FOREIGN KEY**; nilai terbatas dipaksa **CHECK**; kolom wajib `NOT NULL` (teks opsional = `''`, bukan NULL).
- Nama kolom yang tampil di respons API (`date`, `is_scanned`, `read`, `password`, `wa_consent`) sama dengan skema lama, supaya web & mobile tidak ikut berubah.

## 2. ERD

```mermaid
erDiagram
  admins ||--o{ events : "created_by"
  admins ||--o{ orders : "verified_by"
  admins ||--o{ tickets : "scanned_by"
  customers ||--o{ orders : "memesan"
  customers ||--o{ tickets : "memiliki (owner_id)"
  customers ||--o{ reviews : "menulis"
  customers ||--o{ favorite_artists : "mengikuti"
  customers ||--o{ notifications : "menerima"
  customers ||--o{ notify_requests : "minta diingatkan"
  artists ||--o{ events : "tampil di"
  artists ||--o{ favorite_artists : "diikuti"
  events ||--o{ ticket_categories : "punya"
  events ||--o{ orders : "untuk"
  events ||--o{ reviews : "diulas"
  events ||--o{ notify_requests : "ditunggu"
  ticket_categories ||--o{ orders : "dibeli"
  orders ||--o{ tickets : "menerbitkan"

  admins {
    bigint id PK
    text name
    text email UK
    text password "hash bcrypt"
    timestamptz created_at
  }
  customers {
    bigint id PK
    text email UK
    text name "NULL sampai diisi setelah OTP; = depan + belakang"
    text phone "mis. +62 81234567890"
    text first_name "003"
    text last_name "003"
    date birth_date "003, >= 1900-01-01"
    text gender "003, L/P"
    text avatar_url "003, URL Cloudinary"
    timestamptz created_at
  }
  otp_codes {
    bigint id PK
    text email
    text code "6 digit"
    timestamp expires_at
    boolean used
    timestamptz created_at
  }
  artists {
    bigint id PK
    text name
    text genre
    text photo_url
    text bio
    timestamptz created_at
  }
  events {
    bigint id PK
    bigint artist_id FK
    bigint created_by FK "admins, SET NULL"
    text title
    text category
    text venue "teks biasa"
    timestamptz date
    timestamptz end_date "opsional (022)"
    text status "draft | published | closed"
    timestamptz sales_start_at
    timestamptz sales_end_at
    text poster_url
    text gallery "JSON"
    text seatmap "JSON"
    timestamptz created_at
    timestamptz updated_at
  }
  ticket_categories {
    bigint id PK
    bigint event_id FK
    text name "unik per event"
    numeric price
    integer quota
    integer sold
    text benefits
    timestamptz created_at
  }
  orders {
    bigint id PK
    bigint customer_id FK
    bigint event_id FK
    bigint ticket_category_id FK "komposit dengan event_id"
    integer quantity "1..4"
    numeric total_price
    text status
    timestamptz expires_at
    timestamptz paid_at
    text payment_ref
    bigint verified_by FK "admins"
    text full_name
    date birth_date
    text gender "'' | L | P"
    text wa_consent "'' | Ya | Tidak"
    timestamptz created_at
  }
  tickets {
    bigint id PK
    bigint order_id FK
    bigint owner_id FK "customers"
    text qr_code UK "JWT bertanda tangan"
    boolean is_scanned
    timestamptz scanned_at
    bigint scanned_by FK "admins"
    timestamptz created_at
  }
  reviews {
    bigint id PK
    bigint customer_id FK
    bigint event_id FK
    integer rating "1..5"
    text comment
    timestamptz created_at
  }
  favorite_artists {
    bigint id PK
    bigint customer_id FK
    bigint artist_id FK
    timestamptz created_at
  }
  notify_requests {
    bigint id PK
    bigint customer_id FK
    bigint event_id FK
    timestamptz created_at
  }
  notifications {
    bigint id PK
    bigint customer_id FK
    text title
    text message
    boolean read
    timestamptz created_at
  }
```

Kolom lengkap ada di §3. Diagram hanya menampilkan kolom utama.

## 3. Tabel

### Akun

| Tabel | Kolom | Constraint |
|---|---|---|
| `admins` | `id`, `name`, `email`, `password` (bcrypt cost 10), `created_at` | `email` UNIQUE + harus berisi `@`; `name` tidak boleh kosong. Dibuat lewat `scripts/create-admin.ts` |
| `customers` | `id`, `email`, `name`, `phone`, `created_at` | `email` UNIQUE; `name` NULL atau ≤ 80 karakter (NULL = akun baru, `needs_name`); `phone` ≤ 30 |
| `customers` — preferensi (014, 016) | `notify_email_orders`, `notify_email_reminders` (boolean, default `true`); `notify_wa_orders`, `notify_wa_reminders` (boolean NULL = belum pernah diubah customer → nilai efektif nyala hanya bila customer pernah memilih `wa_consent = 'Ya'` di checkout mana pun; begitu toggle diubah, pilihan customer yang dipakai. API selalu mengirim nilai efektif `true`/`false`); `pref_theme` (`light`/`dark`/`system`, default `system`); `pref_locale` (`id`/`en`, NULL = belum memilih); `pref_sidebar` (`panel`/`rail`, default `panel`) | Halaman Pengaturan lewat `GET/PATCH /me/preferences`. WA otomatis pesanan butuh `orders.wa_consent = 'Ya'` **dan** `notify_wa_orders`. Email pesanan (dibuat, lunas, refund) butuh `notify_email_orders`. Pengingat H-1 (015) memakai `notify_wa_reminders` / `notify_email_reminders` |
| `otp_codes` | `id`, `email`, `code`, `expires_at`, `used`, `created_at` | `code` 6 digit; index `(email, code)`; maks 3 permintaan per email per 5 menit (service) |

### Katalog (milik platform)

| Tabel | Kolom | Constraint |
|---|---|---|
| `artists` | `id`, `name`, `genre`, `photo_url`, `bio`, `created_at` | `name` tidak kosong. Tidak bisa dihapus selama dipakai event (`RESTRICT`) |
| `events` | `id`, `artist_id`, `created_by`, `title`, `category`, `event_type` (020), `venue`, `date`, `end_date` (022, opsional), `poster_url`, `banner_url`, `description`, `terms_conditions`, `gallery`, `seatmap` (JSON `{ name, images[] }`, diisi `PUT /events/:id/seatmap`), `status`, `sales_start_at`, `sales_end_at`, `created_at`, `updated_at` | `artist_id` FK `RESTRICT`; `created_by` FK admins `SET NULL`; `status IN ('draft','published','closed')`; `sales_end_at > sales_start_at`; `sales_end_at <= date`; `sales_start_at < date`; `end_date IS NULL OR end_date > date`; `event_type IN ('balapan','festival','komunitas','konferensi','konser','lainnya','pertunjukan','sesi-olahraga','tur','turnamen','workshop')` default `lainnya` (filter "Semua Tipe"; `category` tetap topik bebas) |
| `ticket_categories` | `id`, `event_id`, `name`, `price`, `quota`, `sold`, `benefits`, `created_at` | `event_id` FK `CASCADE`; `UNIQUE (event_id, name)`; `UNIQUE (id, event_id)` (target FK komposit); `price >= 0`, `quota > 0`, `sold >= 0` |

### Transaksi

| Tabel | Kolom | Constraint |
|---|---|---|
| `orders` | `id`, `customer_id`, `event_id`, `ticket_category_id`, `quantity`, `total_price`, `status`, `expires_at`, `created_at`, `paid_at`, `payment_ref`, `payment_type`, `payment_method` (003), `protection_package` (018: `pasti`/`aman`/`tenang` atau NULL; nominalnya tetap di `protection_fee`), `payment_details` jsonb (017: instruksi transaksi Midtrans terakhir = `payment_ref`; Core API `{kind:"core", channel, transaction_id, qr_string, qr_url, deeplink_url, va_number, bank, expiry_time}` atau Snap `{kind:"snap", channel, token, redirect_url}`; tanpa server key / data kartu), `verified_by`, data pemesan (`full_name`, `email`, `phone`, `id_number`, `birth_date`, `gender`, `wa_consent`) | FK customer/event `RESTRICT`; **FK komposit `(ticket_category_id, event_id) → ticket_categories(id, event_id)`** (kategori pasti milik event order); `quantity BETWEEN 1 AND 4`; `status IN ('pending_payment','paid','expired','rejected','refunded','cancelled')`; pending wajib punya `expires_at`; paid wajib punya `paid_at`; `gender IN ('','L','P')`; `wa_consent IN ('','Ya','Tidak')`; `verified_by` FK admins `SET NULL`; `payment_method IN ('midtrans','manual','simulation')` (diisi markOrderPaid) |
| `tickets` | `id`, `order_id`, `owner_id`, `qr_code`, `is_scanned`, `scanned_at`, `scanned_by`, `created_at` | `order_id` FK `CASCADE`; `owner_id` FK customers (berubah saat transfer); `qr_code` UNIQUE; `scanned_by` FK admins `SET NULL` |

Status `cancelled` diisi saat customer membatalkan order pending miliknya (`POST /orders/:id/cancel`).

### Notifikasi keluar (006, 015)

| Tabel | Kolom | Constraint |
|---|---|---|
| `whatsapp_logs` | `id`, `order_id`, `customer_id`, `event_id` (015), `to_number`, `template`, `message`, `provider`, `status`, `error`, `provider_ref`, `created_at` | `template IN ('order_created','order_paid','ticket_resend','event_reminder')`; `status IN ('sent','failed')`, failed wajib punya `error`; pengingat: `order_id` NULL, `event_id` terisi |
| `email_logs` (015) | `id`, `order_id`, `customer_id`, `event_id`, `to_email`, `template`, `subject`, `status`, `error`, `created_at` | `template IN ('order_created','order_paid','refund_processed','event_reminder')`; `status IN ('sent','failed','log')` (`log` = SMTP belum di-set, isi dicetak ke console karena `DEV_EMAIL_LOG=true`); failed wajib punya `error`; FK `SET NULL` |
| `event_reminders` (015) | `id`, `event_id`, `customer_id`, `channel`, `status`, `attempts`, `error`, `updated_at` | `UNIQUE (event_id, customer_id, channel)` = kunci idempotensi pengingat H-1; `channel IN ('whatsapp','email')`; `status IN ('sending','sent','failed')`; `attempts BETWEEN 1 AND 3`; FK `CASCADE` |

Gagal kirim WA/email tidak pernah menggagalkan order, pembayaran, atau refund: hasilnya hanya dicatat di log.

### Interaksi customer

| Tabel | Constraint |
|---|---|
| `reviews` | `UNIQUE (customer_id, event_id)`, `rating BETWEEN 1 AND 5`, FK `CASCADE` |
| `favorite_artists` | `UNIQUE (customer_id, artist_id)`, FK `CASCADE` |
| `notify_requests` | `UNIQUE (customer_id, event_id)`, FK `CASCADE` ("ingatkan saya" saat penjualan dibuka) |
| `notifications` | FK `CASCADE`; index `(customer_id, created_at DESC)` |

## 4. Aturan bisnis yang menyentuh database (PRD §4)

- **Kuota terpakai** = `ticket_categories.sold` (order paid) + jumlah `quantity` order `pending_payment` yang `expires_at > now()`. `POST /orders` mengunci baris kategori (`SELECT ... FOR UPDATE`) sebelum menghitung dan menyimpan, dalam satu transaksi.
- **Lazy expiry:** order pending yang lewat `expires_at` diubah ke `expired` saat dibaca (daftar order, dashboard, checkout); tidak ada cron.
- **Paid:** webhook Midtrans atau verifikasi admin → `status = 'paid'`, `paid_at`, `sold += quantity`, tiket + QR terbit (satu transaksi).
- **Refund:** `paid → refunded`, `sold -= quantity`.
- **Batal oleh customer:** `pending_payment → cancelled` dalam transaksi (lock order lalu kategori); kuota langsung lepas karena hanya `pending_payment` yang dihitung. Bila order sudah membuka Midtrans: status dicek dulu (lunas → batal ditolak), transaksi pending di-expire.
- **Scan:** `is_scanned = true`, `scanned_at`, `scanned_by`; scan kedua ditolak `ALREADY_SCANNED`.
- **Pengingat H-1:** job di proses API (tiap `REMINDER_INTERVAL_MINUTES`, default 60; `REMINDER_JOB=off` untuk mematikan, manual: `bun scripts/run-reminders.ts`) mencari pemilik tiket aktif (order paid, tiket belum dipindai, event bukan draft, mulai dalam 24 jam). Per saluran yang menyala, baris `event_reminders` diklaim dulu lewat `INSERT ... ON CONFLICT`; yang sudah `sent` tidak pernah dikirim lagi, yang `failed` dicoba lagi maks 3x.

## 5. Migrasi, reset, dan data demo

| Script (`wavy-backend/scripts`) | Fungsi |
|---|---|
| `migrate.ts` | Terapkan migration yang belum tercatat di `schema_migrations` (`--status` untuk melihat saja) |
| `db-reset.ts` | Dry-run tanpa argumen. `--confirm=<nama-db>`: simpan admin (+ `backup/admins-*.json`) → `DROP SCHEMA public CASCADE` → jalankan migration → kembalikan admin, semua dalam satu transaksi |
| `seed-demo-v2.ts` | Data demo **fiktif** (artis, konser, kategori, order). Dry-run tanpa argumen, tulis dengan `--confirm=<nama-db>`; tidak pernah otomatis |
| `refresh-events-loket.ts` | Hapus event tanpa foto (poster kosong / URL 404) beserta order, tiket & artis yatimnya, lalu tambah 15 event nyata dari LOKET (EO + logo, poster Cloudinary `wavy/events`, kategori tiket). Dry-run tanpa argumen, tulis dengan `--confirm=<nama-db>`; butuh migration 020 |
| `fill-event-end.ts` | Isi `end_date` event yang masih kosong dengan jam mulai + N jam (`--hours=`, default 3) sebagai perkiraan; event yang sudah punya jam selesai tidak disentuh. Dry-run tanpa argumen, tulis dengan `--confirm=<nama-db>`; butuh migration 022 |
| `create-admin.ts` | Buat admin atau ganti password admin |
| `run-reminders.ts` | Satu putaran pengingat event H-1 (WA / email), aman diulang |

Test (`bun test`) dan e2e memakai migration yang sama di Postgres lokal bernama `*_test`; tidak pernah ke Neon.

## 6. Dihapus dari skema v1

`organizers`, `favorite_organizers`, `waiting_room`, `waiting_list`; kolom `events.organizer_id`, `artists.organizer_id`.
Ditunda (bukan bagian v2): `venues`, `venue_sections`, `category_sections`, `orders.venue_section_id` (`docs/PLAN-v2.md` §7).
