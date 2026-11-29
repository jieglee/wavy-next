# Wavy v3 — Rencana (4 role, Backstage, staff offline)

> Status: **disetujui Kalsah 2026-11-29**, termasuk keputusan §11 A–F dan tambahan offline §7.3.
> **Implementasi 2026-11-29:** semua branch §9 dibuat & di-commit (backend 9, web 11 + `fix/concert-for-you-merge`, mobile 4).
> `bun test` backend 187/187, e2e 4 role 29/29, `next build` lolos, bundle Android Expo lolos, uji unit QR mobile 9/9.
> Penyesuaian dari rencana: manifest staff selalu **penuh** (bukan delta, tiket refund dihapus = hilang dari manifest);
> QR tanpa `exp` (masa berlaku dari status tiket & tanggal event); event selesai = `date + 24 jam` juga untuk scan web;
> `docs/v3` dibuat setelah `test/e2e-4-roles` supaya dokumen mengikuti hasil akhir.
> Menggantikan bagian role di `docs/PLAN-v2.md` (v2 = 2 role). Yang tetap dari v2: skema berbasis migration,
> FK + CHECK, Midtrans, lazy expiry, aturan PRD §4. Venue & pemilih section **tetap ditunda** (PLAN-v2 §7).
> Dasar: `origin/main` ketiga repo per 2026-11-29 (`wavy-next` eee4d3d, `wavy-backend` efaa1ca, `wavy-mobile` b2773a0)
> dan riwayat git alur EO lama (`23719cc`, `1ebe059`, `226623b` di wavy-backend).

## 0. Ringkasan

| Role | Kanal | Login | Wewenang |
|---|---|---|---|
| Pelanggan | web + mobile | email → OTP (tetap) | beli tiket, tiket saya, dst. (tetap) |
| EO (organizer) | web `/backstage` | email + password, daftar 2 tahap | hanya event, artis, order, staff **miliknya** |
| Admin | web `/backstage` | email + password | seluruh platform + Verifikasi EO, Pengguna, Dashboard platform |
| Staff (gate) | **mobile saja** | email + password | scan & statistik check-in event yang **ditugaskan** |

Tanpa komisi/bagi hasil. Event buatan admin dimiliki EO bawaan **Wavy Official**.
Semua batasan akses dicek di backend (403); menu yang bukan hak role tidak tampil.

---

## 1. Skema database (`db/migrations/002_roles_v3.sql`)

`001_init.sql` tidak diedit. DB akan di-reset, tetapi 002 tetap ditulis supaya berlaku juga di atas data 001:
002 membuat organizer **Wavy Official**, mengisi `organizer_id` yang kosong ke Wavy Official, lalu baru `SET NOT NULL`.

### 1.1 ERD

```mermaid
erDiagram
  organizers ||--o{ events : "memiliki"
  organizers ||--o{ artists : "memiliki"
  organizers ||--o{ staff : "mempekerjakan"
  admins ||--o{ organizers : "reviewed_by"
  events ||--o{ ticket_categories : "punya"
  events ||--o{ event_images : "galeri"
  events ||--o{ event_lineup : "line up"
  artists ||--o{ event_lineup : "tampil"
  artists ||--o{ events : "headliner"
  events ||--o{ event_staff : "ditugaskan"
  staff ||--o{ event_staff : "bertugas"
  customers ||--o{ orders : "memesan"
  events ||--o{ orders : "untuk"
  ticket_categories ||--o{ orders : "dibeli"
  orders ||--o{ tickets : "menerbitkan"
  staff ||--o{ tickets : "scanned_by_staff"
  tickets ||--o{ scan_conflicts : "scan ganda"
  staff ||--o{ scan_conflicts : "oleh"

  organizers {
    bigint id PK
    text name
    text email UK
    text password "NULL hanya untuk Wavy Official"
    text status "pending | active | rejected | suspended"
    boolean is_official "tepat satu baris true"
    text whatsapp
    text event_types
    text social_link
    timestamptz email_verified_at
    timestamptz reviewed_at
    bigint reviewed_by FK "admins"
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
    bigint created_by_admin FK "NULL = dibuat EO"
  }
  event_staff {
    bigint id PK
    bigint event_id FK "komposit (event_id, organizer_id)"
    bigint staff_id FK "komposit (staff_id, organizer_id)"
    bigint organizer_id
    timestamptz assigned_at
    timestamptz revoked_at
  }
  ticket_categories {
    bigint id PK
    bigint event_id FK
    timestamptz sales_start_at "NULL = ikut event"
    timestamptz sales_end_at "NULL = ikut event"
    boolean is_active
  }
  tickets {
    bigint id PK
    text code UK "kode 12 karakter untuk Input kode"
    text qr_code UK "token Ed25519"
    timestamptz scanned_at
    bigint scanned_by_staff FK
    bigint scanned_by_organizer FK
    bigint scanned_by_admin FK
    text scanned_device
    uuid scan_client_id UK "idempotensi sinkron"
    timestamptz updated_at "untuk manifest delta"
  }
  scan_conflicts {
    bigint id PK
    bigint ticket_id FK
    bigint event_id FK
    bigint staff_id FK
    uuid client_scan_id UK
    text device_id
    timestamptz scanned_at
    timestamptz received_at
    text reason
  }
```

Diagram hanya menampilkan kolom baru/berubah; kolom 001 lainnya tetap (`docs/DATABASE.md`).

### 1.2 Constraint

| Tabel | Constraint |
|---|---|
| `organizers` | `email` UNIQUE + berisi `@`; `status IN ('pending','active','rejected','suspended')`; `CHECK (password IS NOT NULL OR is_official)`; unique index parsial `WHERE is_official` (maks satu Wavy Official); `rejected` wajib `rejection_reason <> ''`; `suspended` wajib `suspended_at`; `active` wajib `email_verified_at` kecuali official |
| `events` | `organizer_id` NOT NULL FK `RESTRICT`; `UNIQUE (id, organizer_id)`; **FK komposit `(artist_id, organizer_id) → artists(id, organizer_id)`** (headliner milik EO yang sama) |
| `artists` | `organizer_id` NOT NULL FK `RESTRICT`; `UNIQUE (id, organizer_id)` |
| `ticket_categories` | `is_active` NOT NULL default true; `sales_end_at > sales_start_at` bila keduanya diisi. Periode harus di dalam periode event → dicek di service (lintas tabel); status efektif dihitung dari irisan keduanya (§1.3), jadi mengubah periode event tidak bisa membuat data tidak konsisten |
| `event_images` | `event_id` FK `CASCADE`; `url` https; `sort_order >= 0`; `UNIQUE (event_id, sort_order)` DEFERRABLE (urutkan ulang dalam satu transaksi); maks 20 per event (service) |
| `event_lineup` | FK komposit `(event_id, organizer_id)` dan `(artist_id, organizer_id)`; `UNIQUE (event_id, artist_id)` |
| `staff` | `email` UNIQUE; `organizer_id` NOT NULL FK `CASCADE`; `UNIQUE (id, organizer_id)` |
| `event_staff` | FK komposit ke events dan staff lewat `organizer_id` → **staff hanya bisa ditugaskan ke event EO-nya sendiri**, dijamin DB; unique index parsial `(event_id, staff_id) WHERE revoked_at IS NULL` |
| `orders` | `verified_by` (admins) tetap + `verified_by_organizer` FK baru; `CHECK num_nonnulls(verified_by, verified_by_organizer) <= 1` |
| `tickets` | `code` UNIQUE (Crockford base32, ±60 bit); `scanned_by_*` tiga FK `SET NULL`, `CHECK num_nonnulls(...) <= 1`; `CHECK (is_scanned = (scanned_at IS NOT NULL))`; `scanned_device` ≤ 64 |
| `scan_conflicts` | FK ticket/event `CASCADE`, staff `SET NULL`; `client_scan_id` UNIQUE (idempoten); `reason IN ('already_scanned','lost_first_scan','revoked','not_assigned','staff_inactive','wrong_event')` |
| `events.terms_conditions` | diganti `terms jsonb` `[{title, items[]}]`, `CHECK jsonb_typeof(terms) = 'array'`. API tetap mengirim `terms_conditions` (HTML hasil render server, di-escape) supaya halaman detail web & mobile lama tetap jalan |
| `events.gallery` | dipindah ke `event_images`; API tetap mengirim `gallery: string[]` |

### 1.3 Status penjualan per kategori (PRD §4.1 diperluas)
`sales_status` kategori = `inactive` (is_active false, **disembunyikan dari pelanggan**) | `closed` (event di-close) | `upcoming` | `on_sale` | `sold_out` | `ended`,
dengan jendela efektif = `[GREATEST(event.sales_start_at, cat.sales_start_at), LEAST(event.sales_end_at, cat.sales_end_at)]`.
`POST /orders` menolak dengan kode `CATEGORY_INACTIVE` / `CATEGORY_NOT_ON_SALE` (di dalam transaksi + `FOR UPDATE` kategori, seperti sekarang).
Status event = agregat kategorinya. **Publish wajib**: deskripsi tidak kosong **dan** ≥ 1 kategori aktif (`DESCRIPTION_REQUIRED`, `NO_TICKET_CATEGORY`).

---

## 2. Auth & otorisasi

- Tiga token terpisah: customer (tetap), **backstage** `{ role: 'admin' | 'organizer', sub }`, **staff** `{ role: 'staff', sub }`.
- Middleware backstage **membaca status dari DB di setiap request** → suspend EO langsung berlaku (token lama ditolak `ORGANIZER_SUSPENDED`). Staff EO yang suspended tetap bisa scan & sinkron (keputusan D: tiket tetap berlaku). Staff yang dinonaktifkan: lihat §7.3.
- Helper `scope(actor)`: EO → `organizer_id = actor.organizerId` dipaksa; admin → semua, opsional `?organizer_id=`. Resource ada tapi milik EO lain → **403 `NOT_OWNER`**; tidak ada → 404.
- Admin membuat event/artis/staff atas nama EO mana pun (field `organizer_id` wajib untuk admin, default Wavy Official; diabaikan untuk EO).
- EO alur 2 tahap (dari riwayat git): `register` (status `pending`, kirim OTP) → `verify-email` → menunggu admin. Login EO pending/ditolak/suspended → 403 dengan pesan & alasan. Ditolak boleh mendaftar ulang. Setuju/tolak/suspend → email ke EO (nodemailer yang sudah ada).
- Event milik EO yang suspended: hilang dari katalog pelanggan, order baru ditolak `ORGANIZER_SUSPENDED`; tiket yang sudah terbit tetap berlaku.

---

## 3. Endpoint (`/api/v1`)

### 3.1 Auth & akun
| Method | Path | Ket. |
|---|---|---|
| POST | `/auth/organizer/register`, `/auth/organizer/verify-email`, `/auth/organizer/resend-otp` | 2 tahap, rate limit |
| POST | `/backstage/login` `{ role: 'admin'|'organizer', email, password }` | menggantikan `/admin/login` (alias dipertahankan sementara) |
| GET/PATCH | `/backstage/me`, POST `/backstage/me/password` | Pengaturan akun EO & admin |
| POST | `/staff/login`; GET/PATCH `/staff/me`; POST `/staff/me/password` | |

### 3.2 Backstage (EO & admin, di-scope) — pindahan `backoffice` yang sekarang di `/admin/*`
| Path | Ket. |
|---|---|
| `GET/POST /backstage/events`, `GET/PUT/DELETE /backstage/events/:id` | `?tab=upcoming|ended|draft&q=&organizer_id=` |
| `POST /backstage/events/:id/publish|close-sales|reopen-sales` | aturan §1.3 |
| `GET/POST /backstage/events/:id/ticket-categories`, `PUT/DELETE /backstage/ticket-categories/:id`, `PATCH .../:id/active` | periode + toggle aktif |
| `GET/POST/DELETE /backstage/events/:id/images`, `PUT /backstage/events/:id/images/order` | galeri |
| `PUT /backstage/events/:id/terms`, `PUT /backstage/events/:id/lineup` | S&K terstruktur, line up |
| `/backstage/artists*` | di-scope per EO |
| `GET /backstage/dashboard`, `/dashboard/sales` | EO: event miliknya; admin: semua / per EO |
| `GET /backstage/events/:id/stats/sales|visitors|checkin` | Bklit di web |
| `GET /backstage/orders`, `/orders/:id`, `POST /orders/:id/verify|refund` | `verified_by_*` dicatat sesuai role |
| `GET /backstage/events/:id/tickets` | Daftar pemilik tiket |
| `POST /backstage/scan/validate` `{ qr | code, event_id }` | scan web (Kamera / Input kode) |
| `GET /backstage/events/:id/scan-conflicts` | tampil di Validasi |
| `GET/POST /backstage/staff`, `PATCH/DELETE /backstage/staff/:id`, `PUT /backstage/events/:id/staff` | buat & tugaskan |
| `GET /backstage/orders/export?format=csv|xlsx&event_id=` | Rekap data (stream, escape formula `= + - @`, CSV ber-BOM) |
| `POST /backstage/uploads/sign` `{ kind: banner|poster|gallery|artist }` | signed upload Cloudinary |

### 3.3 Admin saja (`role = admin`, EO → 403)
`GET /admin/organizers?status=`, `GET /admin/organizers/:id`, `POST /admin/organizers/:id/approve|reject {reason}|suspend {reason}|unsuspend`,
`GET /admin/users?type=organizer|customer|staff`, `GET /admin/platform/stats` (+ `/stats/daily`, `/stats/top-events` yang sudah ada).

### 3.4 Staff (mobile)
| Method | Path | Ket. |
|---|---|---|
| GET | `/staff/events` | event yang ditugaskan (aktif) |
| GET | `/staff/events/:id/manifest?since=<version>` | `{ version, server_time, tickets: [{ id, code, category, owner_name, status: valid|scanned|revoked, scanned_at }] }`, delta bila `since` |
| POST | `/staff/sync` | batch ≤ 500 `{ device_id, scans: [{ client_scan_id, ticket_code, event_id, scanned_at }] }` → hasil per item |
| GET | `/staff/events/:id/stats` | statistik check-in |

### 3.5 Publik
`GET /tickets/public-key` → `{ keys: [{ kid, alg: 'Ed25519', public_key }] }` (daftar, untuk rotasi).
Respons konser menambah `organizer: { id, name }`, periode & `sales_status` per kategori; kategori nonaktif tidak dikirim.

---

## 4. QR Ed25519

- Format ringkas (bukan JWT, karena `jsonwebtoken` tidak mendukung EdDSA): `WV1.<payload base64url>.<sig base64url>`,
  payload `{ k: kid, t: ticket_code, e: event_id, x: exp }`. Tanda tangan: `node:crypto` Ed25519 di Bun.
- Env: `TICKET_SIGNING_KEY` (PKCS8 base64), `TICKET_SIGNING_KID`. Script `scripts/gen-ticket-key.ts` membuat pasangan kunci.
- Mobile memverifikasi dengan `@noble/ed25519` + `@noble/hashes` (JS murni, jalan di Expo Go).
- QR tidak berubah saat transfer (hanya pemilik). Refund → tiket `revoked` di manifest.

---

## 5. Web (`wavy-next`)

| Route | Isi |
|---|---|
| `/creator` | **placeholder** sederhana: tombol Daftar & Masuk (landing asli dibuat teman di branch sendiri; placeholder dibuat satu file supaya mudah ditimpa) |
| `/creator/register` | tahap 1 data EO → tahap 2 OTP email → layar "menunggu persetujuan" |
| `/creator/login`, `/admin/login` | dua pintu masuk ke portal yang sama `/backstage` |
| `/backstage/dashboard` | EO: event miliknya; admin: semua + filter EO |
| `/backstage/events` | tab Akan datang / Berakhir / Draft, cari + filter (admin: filter EO), kartu banner/tanggal/lokasi, "Kelola event" |
| `/backstage/events/new`, `/backstage/events/[id]/settings` | tab Informasi umum (banner 16:9 + poster + petunjuk ukuran) / Jadwal & lokasi / Penjualan → setelah simpan langsung ke Kategori tiket dengan ajakan "Tambah kategori tiket" |
| `/backstage/events/[id]/*` | ruang kerja + sub-sidebar: **Event** (`description`, `gallery`, `tickets`, `terms`, `lineup`), **Penjualan** (`sales`, `transactions`), **Pengunjung** (`visitors`, `owners`), **Validasi** (`checkin`, `scan` tab Kamera/Input kode, daftar scan ganda), **Staff** |
| `/backstage/staff`, `/backstage/artists`, `/backstage/reports`, `/backstage/account` | Rekap data = export CSV/XLSX per event & semua |
| `/backstage/organizers[/id]`, `/backstage/users`, `/backstage/platform` | **admin saja** (Verifikasi EO dengan alasan tolak/suspend, Pengguna, Dashboard platform) |

- `/admin/(panel)/*` lama dihapus, `/admin/*` dialihkan ke `/backstage/*`. Proxy: cookie backstage + cek role optimistis; backend tetap penentu.
- Editor deskripsi: **Tiptap** (StarterKit + Link; paragraf, tebal, list, link), keluaran HTML yang disanitasi seperti sekarang.
- Galeri: unggah banyak, hapus, urutkan dengan tombol naik/turun (aman di 360px & keyboard).
- S&K: kelompok berjudul + poin per poin. Pratinjau memakai **komponen yang sama** dengan detail pelanggan (`concert-description`, `concert-gallery`, `concert-terms`, `concert-ticket-sidebar`).
- Tabel kategori: No, Nama, Harga, Terjual/Kuota, toggle Aktif, Periode penjualan, Aksi. Di 360px jadi kartu.
- Sub-sidebar di 360px → baris tab bergulir horizontal. Semua teks lewat next-intl (id/en), warna lewat token, chart Bklit.
- Upload: signed upload langsung ke Cloudinary (`wavy/events`, artis di `wavy/artists`), cadangan input URL https.
- Pelanggan: detail konser menampilkan nama EO & periode per kategori; kategori nonaktif tersembunyi.

---

## 6. Mobile (`wavy-mobile`)

| Layar | Isi |
|---|---|
| `login.tsx` | + link "Masuk sebagai petugas" → `/staff/login` |
| `(staff)/events` | event tugas + status data (diunduh kapan, versi) |
| `(staff)/events/[id]` | Unduh data (manifest), statistik check-in, status sinkron, tombol Sinkron sekarang |
| `(staff)/events/[id]/scan` | `expo-camera` (barcode QR) + input kode; hasil layar penuh **VALID** (hijau) / **SUDAH DIPAKAI** (kuning, jam & perangkat scan pertama) / **TIDAK VALID** (merah, alasan) + `expo-haptics` + bunyi `expo-audio` |
| `(staff)/history` | riwayat scan lokal + status sinkron per item (menunggu / tersinkron / ditolak server) |
| `(staff)/account` | profil, ubah password, keluar (menghapus data lokal) |

Sesi staff disimpan terpisah (SecureStore); root layout memilih grup `(app)` atau `(staff)` sesuai sesi.
Pelanggan: tampilkan nama EO & periode per kategori, sembunyikan kategori nonaktif. Semua teks i18n id/en.

---

## 7. Offline sync

### 7.1 Alur
1. **Unduh data** (online): public key + manifest event → `expo-sqlite` (`manifests`, `tickets`, `scan_queue`). Simpan `server_time − device_time` sebagai `clock_offset`.
2. **Scan** (selalu lokal, online maupun offline): parse `WV1` → verifikasi tanda tangan & `kid` & `exp` → `event_id` = event aktif → cari `code` di manifest → status lokal.
   Valid → tandai terpakai lokal + masukkan antrean `{ client_scan_id (uuid), code, event_id, scanned_at = device_time + clock_offset }` dalam satu transaksi SQLite.
   Input kode: sama, tanpa langkah tanda tangan (kode hanya dicari di manifest).
3. **Sinkron**: otomatis saat online (NetInfo: saat tersambung kembali + tiap 20 detik bila antrean tidak kosong) dan tombol manual. Setelah kirim, tarik manifest delta (`since=version`) supaya scan dari perangkat lain ikut terlihat.
4. **Server** per item, dalam transaksi + `SELECT ... FOR UPDATE` tiket:
   - `client_scan_id` sudah ada (di `tickets.scan_client_id` atau `scan_conflicts`) → kembalikan hasil lama (**idempoten**).
   - staff tidak ditugaskan pada `scanned_at` (cek `assigned_at`/`revoked_at`) → `scan_conflicts` reason `not_assigned`.
   - tiket refund/batal → `revoked`.
   - belum discan → jadi pemenang (`scanned_at`, `scanned_by_staff`, `scanned_device`, `scan_client_id`).
   - sudah discan dan `scanned_at` baru **lebih awal** → **first-scan-wins**: baru jadi pemenang, pemenang lama dipindah ke `scan_conflicts` (`lost_first_scan`); sebaliknya baru masuk `scan_conflicts` (`already_scanned`).
   - Scan web EO/admin memakai fungsi yang sama (langsung, tanpa antrean).
5. Scan ganda tampil di Validasi EO/admin (tiket, dua waktu, dua perangkat/petugas).

### 7.2 Risiko & mitigasi
| Risiko | Mitigasi |
|---|---|
| Dua perangkat offline memindai tiket yang sama → keduanya "VALID" di gate | Tidak bisa dicegah tanpa jaringan; dicatat di `scan_conflicts`. Sinkron otomatis tiap 20 detik saat ada sinyal memperkecil jendela. Disarankan satu kategori/pintu per petugas |
| Jam HP salah | `clock_offset` dari `server_time` saat unduh; server juga menyimpan `received_at`; offset ekstrem (> 1 jam) ditandai di riwayat |
| Manifest basi (refund/order baru setelah unduh) | Delta sync tiap sinkron; layar event memperlihatkan "data diunduh X menit lalu"; tiket bertanda tangan sah tapi tidak ada di manifest → "TIDAK VALID — perbarui data" bila online, langsung tarik delta lalu cek ulang |
| Kunci privat bocor | Kunci hanya di env backend, `kid` mendukung rotasi; QR lama bisa ditolak dengan menghapus `kid` dari daftar publik |
| Data pribadi di HP petugas | Manifest data minimum (§7.3), dihapus otomatis (§7.3) |
| Staff dinonaktifkan/penugasan dicabut saat offline | Scan lokal tetap jalan; saat sinkron diputus per waktu scan (§7.3); yang ditolak tampil "ditolak server" di riwayat dan tercatat di `scan_conflicts` |
| Antrean hilang (app di-uninstall sebelum sinkron) | Peringatan sebelum keluar bila antrean tidak kosong; badge jumlah belum tersinkron |
| Expo Go | Hanya modul yang ada di Expo Go: `expo-camera`, `expo-sqlite`, `expo-haptics`, `expo-audio`, `@react-native-community/netinfo`, `@noble/*` (JS murni). Diuji di HP nyata sebelum dianggap selesai |

### 7.3 Tambahan yang disetujui 2026-11-29

1. **Sesi offline.** Sesi staff (token + profil + event tugas) disimpan di SecureStore; app bisa dibuka & scan tanpa jaringan.
   Token kedaluwarsa (berlaku 12 jam) **tidak menghentikan scan**. Saat online dan sinkron menerima 401, app meminta login ulang;
   antrean tetap tersimpan dan dikirim setelah login.
2. **Manifest data minimum**: `id`, `code`, `category`, `owner_name`, `status`, `scanned_at` — tanpa email, telepon, NIK, tanggal lahir.
   Disimpan di `expo-sqlite`, **dihapus otomatis** bila (a) event selesai (`date + 24 jam`, karena event belum punya jam selesai),
   (b) server menjawab staff nonaktif, atau (c) logout. Antrean scan yang belum terkirim disimpan terpisah tanpa nama pemilik,
   supaya tetap bisa disinkron setelah manifest dihapus.
3. **Staff dinonaktifkan**: kolom `staff.deactivated_at` (`CHECK is_active = (deactivated_at IS NULL)`).
   Saat sinkron, scan dengan `scanned_at` (terkoreksi `clock_offset`) **sebelum** `deactivated_at` diterima; sesudahnya ditolak dan dicatat
   di `scan_conflicts` dengan reason `staff_inactive`. Supaya scan lama tetap bisa dikirim, login staff nonaktif tetap berhasil tetapi
   mendapat token **khusus sinkron** (`scope: 'sync'`, 1 jam) — semua endpoint staff lain menjawab 403 `STAFF_INACTIVE`.
   Penugasan yang dicabut (`event_staff.revoked_at`) diperlakukan sama per event (reason `not_assigned`).

---

## 8. Data demo (`scripts/seed-demo-v3.ts`, dry-run tanpa argumen, tulis dengan `--confirm=<nama-db>`)

Fiktif semua: 1 admin (via `create-admin.ts`), EO **Wavy Official** + "Gelombang Kreatif" (aktif) + "Nada Senja Organizer" (pending, email terverifikasi);
2 staff per EO aktif (ditugaskan ke sebagian event); event: draft, tayang (kategori `on_sale`, `upcoming`, `ended`, `inactive`, `sold_out`), closed, sudah berakhir;
customer demo dengan order paid (tiket ber-QR Ed25519), pending, expired, cancelled, dan beberapa tiket sudah discan + 1 scan ganda.
`db-reset.ts` tetap pakai `--confirm`. Semua kata sandi demo dicetak di output seed, bukan di repo.

---

## 9. Branch (ditumpuk, push, tanpa PR/merge, tanpa atribusi AI)

| Repo | Urutan (masing-masing dari branch sebelumnya, pertama dari `origin/main`) |
|---|---|
| wavy-backend | `feat/db-schema-v3` → `feat/backstage-auth` (EO register 2 tahap, login, middleware role, akun) → `feat/admin-organizers` (verifikasi, suspend, email, pengguna, platform) → `feat/backstage-scope` (pindah `/admin` → `/backstage`, scoping, kategori periode/aktif, galeri, S&K, line up, publish) → `feat/cloudinary-upload` → `feat/ticket-ed25519` → `feat/staff-api` (staff, tugas, manifest, sync, konflik) → `feat/order-export` → `chore/seed-demo-v3` |
| wavy-next | `docs/plan-v3` → `feat/creator-entry` → `refactor/backstage-shell` (menu per role, proxy, akun) → `feat/backstage-events` (daftar, form 3 tab, ruang kerja, kategori) → `feat/backstage-event-content` (editor, galeri, S&K, line up, pratinjau) → `feat/backstage-sales-visitors` (statistik, transaksi, pemilik, rekap) → `feat/backstage-validation-staff` (scan web, check-in, konflik, staff) → `feat/backstage-admin-platform` → `feat/customer-category-period` → `docs/v3` (PRD, DESIGN, DATABASE/ERD) → `test/e2e-4-roles` |
| wavy-mobile | `feat/customer-category-period` → `feat/staff-auth` → `feat/staff-offline-scan` → `feat/staff-sync` |

Port dev/e2e 3001+ (backend test di port lain, bukan 1420 bila sedang dipakai); semua server dimatikan setelah selesai.

### Uji
- Backend `bun test`: scoping 403 per role untuk setiap endpoint, alur EO, kategori periode/aktif, publish, Ed25519, **sync** (idempoten, first-scan-wins dua arah, not_assigned, revoked), export.
- `e2e/demo.mjs` 4 role: admin (verifikasi EO, event Wavy Official), EO (daftar → disetujui → event → kategori → staff), pelanggan (beli → QR), staff (**lewat API**: login → manifest → sync, termasuk scan ganda → muncul di Validasi web). UI mobile staff diuji manual di Expo Go (tidak bisa diotomasi di sini); logika verifikasi & antrean dipisah ke modul TS murni dan diuji unit.

---

## 10. Perkiraan ukuran

| Repo | Perkiraan | Catatan |
|---|---|---|
| wavy-backend | ± 4.000–5.000 baris (≈ 40% test) | bagian terbesar: scoping + sync |
| wavy-next | ± 7.000–9.000 baris | ruang kerja event + editor konten paling besar |
| wavy-mobile | ± 2.500–3.000 baris | offline sync + layar scan |
| Dependensi baru | backend `exceljs`; web `@tiptap/react` `@tiptap/starter-kit` `@tiptap/extension-link`; mobile `expo-camera` `expo-sqlite` `expo-haptics` `expo-audio` `@react-native-community/netinfo` `@noble/ed25519` `@noble/hashes` | |

### Env baru
Backend: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `TICKET_SIGNING_KEY`, `TICKET_SIGNING_KID`.
Web & mobile: tidak ada (cloud name & signature datang dari `/backstage/uploads/sign`; public key dari `/tickets/public-key`).

---

## 11. Keputusan yang perlu dikonfirmasi Kalsah

| # | Topik | Usulan |
|---|---|---|
| A | Artis | Milik EO; headliner & line up wajib artis EO yang sama (FK komposit). Admin memilih EO dulu, baru artis |
| B | Line up | `events.artist_id` tetap headliner (keputusan v2 #8), ditambah tabel `event_lineup` untuk artis lain |
| C | Login | Dua pintu (`/creator/login`, `/admin/login`), satu portal `/backstage`, satu endpoint `/backstage/login` dengan `role` |
| D | EO suspended | Event disembunyikan dari pelanggan & order baru ditolak; tiket terbit tetap berlaku dan tetap bisa discan |
| E | Staff | Satu staff = satu EO; dibuat EO atau admin; nonaktif ≠ hapus (riwayat scan tetap) |
| F | Verifikasi order | EO boleh verifikasi manual & refund order event miliknya (dicatat `verified_by_organizer`) |
