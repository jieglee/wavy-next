# Wavy — PRD (Product Requirements, versi ringkas)

> Dokumen acuan scope & aturan bisnis. Versi **v3** (4 role), rencana lengkap di `docs/PLAN-v3.md`,
> skema database di `docs/DATABASE.md`. `docs/PLAN-v2.md` dan `docs/AUDIT.md` adalah riwayat.
> Kalau ada konflik antara dokumen ini dan kode, dokumen ini yang benar — kodenya yang diperbaiki.

## 1. Ringkasan

Wavy adalah platform tiket konser. **EO** (event organizer) mendaftar, disetujui admin, lalu mengelola event,
artis, kategori tiket, penjualan, dan petugas gate miliknya di **Backstage**. **Admin** mengelola seluruh platform
(verifikasi EO, semua event/order, pengguna). **Pelanggan** membeli tiket dan masuk venue dengan QR.
**Staff** (petugas gate) memindai QR di app mobile, juga tanpa internet.
Proyek UKK Rekayasa Perangkat Lunak.

- Frontend: `wavy-next` — Next.js 16, React 19, Tailwind v4, next-intl (id/en). Halaman pelanggan + Backstage (`/backstage`).
- Backend: `wavy-backend` — Bun + Hono + raw SQL (postgres-js), NeonDB, `/api/v1`, port 1420. Skema: `db/migrations/*.sql`.
- Mobile: `wavy-mobile` — Expo SDK 58 + expo-router + NativeWind, jalan di Expo Go. Pelanggan + **mode staff** (scan offline).
- Tanpa komisi/bagi hasil.

## 2. Role

| Role | Kanal | Login | Area |
|---|---|---|---|
| Pelanggan | web + mobile | Email → OTP; akun baru isi nama | Katalog, checkout, tiket QR, riwayat, profil |
| EO | web | `/creator/login`, email + password; daftar 2 tahap di `/creator/register` | Backstage: hanya data **miliknya** |
| Admin | web | `/admin/login`, email + password | Backstage: semua EO + Verifikasi EO, Pengguna, Dashboard platform |
| Staff | mobile + web | Email + password (dibuat EO/admin); web: `/staff/login` | Event yang ditugaskan: scan, riwayat; app: unduh data & sinkron offline, web: online |

EO & admin memakai satu portal (`/backstage`) dengan menu per role. Menu yang bukan hak role tidak tampil, dan endpoint-nya menolak (403).
Tidak ada role superadmin terpisah. Event buatan admin tanpa EO dimiliki EO bawaan **Wavy Official**.

## 3. Scope per role

### Pelanggan
- Masuk: email → OTP → isi nama (akun baru) → `PATCH /me`
- Katalog & detail konser: nama EO, line up, kategori aktif dengan periode & status penjualan masing-masing, galeri, S&K
- Checkout satu kategori (maks 4), kategori di luar periode/nonaktif tidak bisa dipilih; bayar Midtrans atau tunggu verifikasi
- Tiket saya: QR (Ed25519) + kode tiket 12 karakter; transfer; batalkan order pending; riwayat; profil & level

### EO (Backstage)
- Daftar 2 tahap: data EO → OTP email → menunggu admin; status pending/ditolak (alasan)/ditangguhkan tampil saat login
- Dashboard (event miliknya), Daftar event (tab Akan datang/Berakhir/Draft, cari, filter), Buat event (3 tab)
- Ruang kerja event: Deskripsi (editor), Galeri, Kategori tiket (periode, aktif), S&K, Line up, Pengaturan, Pratinjau;
  Penjualan (statistik, transaksi + verifikasi/refund); Pengunjung (statistik, pemilik tiket); Validasi (statistik check-in,
  scan ganda, scan web Kamera/Input kode); Staff event
- Staff (buat, nonaktifkan, tugaskan), Artis (milik EO), Rekap data (export CSV/XLSX), Pengaturan akun

### Admin (Backstage)
- Semua menu EO untuk semua EO (filter EO; buat event/artis/staff atas nama EO mana pun atau Wavy Official)
- Verifikasi EO: setujui, tolak (alasan), tangguhkan (alasan, langsung berlaku), aktifkan lagi — email ke EO
- Pengguna (EO, pelanggan, staff), Dashboard platform, Pengaturan akun

### Staff (mobile)
- Event yang ditugaskan; unduh data tiket (manifest); scan Kamera / Input kode dengan hasil VALID / SUDAH DIPAKAI /
  TIDAK VALID + getar + bunyi; riwayat scan; sinkron otomatis & manual; akun (nama, password, keluar)
- Bekerja penuh tanpa internet (§4.10)

### Staff (web)
- Masuk lewat "Masuk sebagai petugas" di login pelanggan (`/staff/login`); sesi sendiri (cookie `wavy_staff_token`),
  akun nonaktif tidak bisa masuk
- Event tugas (berlangsung/akan datang vs selesai, progres check-in); halaman event: statistik + scan Kamera / Input kode
  yang **diputuskan server saat itu juga** (`POST /staff/events/:id/scan`, aturan sama dengan sinkron app; scan ganda
  tercatat di Validasi); riwayat scan dari server (`GET /staff/scans`, web & app); akun (nama, password, keluar)
- Butuh internet; untuk gate tanpa internet tetap pakai app

## 4. Aturan bisnis (wajib ditegakkan di backend)

1. **Status penjualan dihitung.** Per kategori: nonaktif → `inactive` (disembunyikan dari pelanggan); event tidak `published`
   → `closed`; di luar jendela efektif = irisan periode event & periode kategori → `upcoming`/`closed`; kuota habis → `sold_out`;
   selain itu `open`. Status event = agregat kategori aktif.
2. **`POST /orders` menolak** event closed/di luar tenggat, kategori nonaktif (`CATEGORY_INACTIVE`), kategori di luar periode
   (`CATEGORY_NOT_ON_SALE`), kuota habis, EO ditangguhkan (`ORGANIZER_SUSPENDED`). Kategori wajib milik event (FK komposit).
3. **Anti-oversell:** kuota terpakai = paid + pending belum expired; cek & reservasi dalam satu transaksi dengan row lock.
4. **Pending expired setelah 15 menit** (lazy expiry); pelanggan bisa membatalkan pending miliknya.
5. **Sesi terpisah:** pelanggan, Backstage (EO/admin), staff. Status EO & staff dibaca dari DB di setiap request
   (suspend/nonaktif langsung berlaku). Proxy web menolak `/backstage/*` tanpa sesi.
6. **Kepemilikan:** EO hanya data miliknya (403 `NOT_OWNER`); headliner, line up, dan staff wajib milik EO yang sama (FK komposit).
7. **Publish** wajib deskripsi dan ≥ 1 kategori aktif.
8. **Pembayaran:** Midtrans Snap (sandbox) + verifikasi manual oleh admin atau EO pemilik (dicatat siapa).
9. **QR tiket ditandatangani Ed25519** (`WV1.<payload>.<signature>`); public key di `GET /tickets/public-key`.
10. **Scan offline & sinkron:** staff memutuskan scan dari data di HP (tanda tangan + manifest data minimum, tanpa email/telepon/NIK).
    Sinkron idempoten (`client_scan_id`), **scan paling awal menang** (waktu scan dikoreksi selisih jam server); scan ganda dan
    penolakan dicatat di `scan_conflicts` dan tampil di Validasi. Scan dari staff nonaktif / penugasan dicabut diterima bila waktunya
    sebelum penonaktifan/pencabutan, sesudahnya ditolak. Event dianggap selesai 24 jam setelah mulai; data tiket di HP dihapus
    saat event selesai, staff dinonaktifkan, atau keluar.
11. **EO ditangguhkan:** event disembunyikan dari pelanggan & order baru ditolak; tiket yang sudah terbit tetap berlaku dan bisa discan.

## 5. Kebutuhan non-fungsional

- Responsif mobile-first, layak di 360px (termasuk Backstage).
- Error harus kelihatan; dilarang data mock dan toast sukses palsu.
- i18n id/en untuk semua teks UI (web & mobile; `npm run i18n:check`).
- Konsistensi desain sesuai `docs/DESIGN.md` (token, chart Bklit).
- Skema hanya dari `db/migrations/*.sql`; semua relasi FK, nilai terbatas CHECK.
- Upload gambar: signed upload Cloudinary lewat backend (folder `wavy/events`, `wavy/artists`), cadangan input URL.

## 6. Fase kerja

| Fase | Isi | Status |
|---|---|---|
| v2 | 2 role, skema v2, login pelanggan satu alur | Selesai (lihat PLAN-v2) |
| v3 | 4 role, Backstage, QR Ed25519, staff offline | Diimplementasikan 2026-11-29 (PLAN-v3) |
| ditunda | Venue & pemilih section 3D/2D | PLAN-v2 §7 |

## 7. Skenario demo UKK (uji akhir — `e2e/demo.mjs`, 29 langkah)

1. EO daftar dari navbar "Kerja sama" (data → OTP) → login ditolak selama pending.
2. Admin menyetujui EO (email terkirim); tolak wajib alasan.
3. EO: artis → event 3 tab → publish terkunci tanpa kategori & deskripsi → kategori + deskripsi + S&K → publish; EO tidak bisa membuka data EO lain.
4. Pelanggan: OTP → checkout → EO verifikasi pembayaran → tiket + QR Ed25519 + kode.
5. Kuota habis ditolak; kategori nonaktif tersembunyi & ditolak; tutup/buka penjualan.
6. Staff: dibuat & ditugaskan EO → login (API app) → manifest tanpa data pribadi → sinkron offline idempoten → scan web VALID lalu
   SUDAH DIPAKAI → scan ganda tampil di Validasi → staff nonaktif: scan sebelum diterima, sesudah ditolak.
7. Admin tangguhkan EO → sesi EO berakhir, event hilang, order ditolak → aktifkan lagi; filter EO & export XLSX; platform di 360px.
8. Akses: `/backstage` wajib sesi, sesi pelanggan ditolak, `/admin/*` dialihkan; ganti bahasa.
9. Backend mati → pesan error, bukan data palsu.

UI mode staff di app mobile (kamera, offline) diuji manual di Expo Go; logika verifikasi QR & keputusan scan diuji unit (`npm run test:staff`).

## 8. Di luar scope

Komisi/bagi hasil, app mobile untuk EO/admin, rilis store (cukup Expo Go), refund otomatis, multi-currency,
venue & pemilih section (ditunda).
