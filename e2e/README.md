# E2E — skenario demo UKK v3 (PRD §7, 4 role)

`demo.mjs` menjalankan seluruh skenario demo dengan Chromium headless (playwright-core)
terhadap backend + Postgres **lokal** `*_test`. Tidak pernah ke Neon.

## Langkah

1. Backend (repo `wavy-backend`, skema v3: `chore/seed-demo-v3` atau lebih baru), DB lokal `*_test` yang skemanya
   sudah dibangun (`bun test` untuk `wavy_test`, atau `bun scripts/db-reset.ts --confirm=<db>` untuk DB lokal lain):

   ```sh
   KEY=$(bun -e 'import {generateSigningKey} from "./src/utils/ticket-signing"; console.log(generateSigningKey().TICKET_SIGNING_KEY)')
   PORT=3002 DATABASE_URL=postgres://postgres:postgres@localhost:5432/wavy_test DATABASE_SSL=disable \
   SMTP_HOST=127.0.0.1 SMTP_PORT=2525 SMTP_USER=e2e SMTP_PASS=e2e SMTP_FROM=e2e@wavy.test \
   JWT_SECRET=e2e-secret TICKET_SIGNING_KEY=$KEY TICKET_SIGNING_KID=e2e MIDTRANS_SERVER_KEY= bun src/index.ts
   ```

   Email (OTP pelanggan, verifikasi & keputusan EO) diterima sink SMTP palsu milik skrip (`smtp-sink.mjs`);
   kode OTP dibaca dari tabel `otp_codes`.

2. Frontend (port 3001 — termasuk origin yang diizinkan CORS backend):

   ```sh
   NEXT_PUBLIC_API_URL=http://localhost:3002/api/v1 npx next build && npx next start -p 3001
   ```

3. Jalankan:

   ```sh
   cd e2e && npm install && npm run demo
   ```

Env opsional: `E2E_WEB`, `E2E_API`, `E2E_DB_URL` (wajib localhost + nama `*_test`), `E2E_SMTP_PORT` (harus sama dengan
`SMTP_PORT` backend), `E2E_IMG_PORT` (default 2526; server gambar uji poster/banner milik skrip), `CHROMIUM_PATH`, `E2E_HEADED=1`.

## Isi skenario (30 langkah)

| Role | Yang diuji |
|---|---|
| EO | Navbar "Kerja sama" → `/creator` → daftar 2 tahap (validasi form, OTP email) → login ditolak selama pending; setelah disetujui: artis, buat event 3 tab (gambar lewat URL), publish terkunci tanpa kategori & deskripsi, 2 kategori, editor deskripsi, S&K, publish; verifikasi pembayaran di Daftar transaksi; toggle kategori nonaktif; tutup/buka penjualan; staff + penugasan; scan web (Input kode) VALID → SUDAH DIPAKAI; scan ganda tampil di Validasi; export CSV miliknya (event EO lain 403) |
| Admin | `/admin/login` → Backstage; setujui EO (email terkirim), tolak wajib alasan, tangguhkan (sesi EO langsung berakhir, event hilang dari katalog, order ditolak) lalu aktifkan lagi; filter EO; export XLSX; Dashboard platform & Pengguna di 360px |
| Pelanggan | OTP + isi nama, event tanpa denah venue: "Beli Tiket" langsung ke checkout & `/venue` dialihkan (404 hanya untuk event yang tidak ada), checkout, tiket + QR Ed25519 (diverifikasi offline dengan public key) + kode tiket, kuota habis ditolak, kategori nonaktif tersembunyi & `CATEGORY_INACTIVE` |
| Staff | Lewat API yang sama dengan app mobile: login, hanya event tugas, manifest tanpa email/NIK, token staff ditolak Backstage, sinkron offline idempoten, scan ganda, staff nonaktif (scan sebelum penonaktifan diterima, sesudahnya `staff_inactive`) |
| Umum | `/backstage` wajib sesi, sesi pelanggan tidak bisa masuk, `/admin/*` lama dialihkan, ganti bahasa di shell, backend mati → pesan error (bukan data palsu) |

UI mode staff di app mobile (kamera, offline) tidak bisa diotomasi di sini; diuji manual di Expo Go.

Hasil per langkah tercetak di terminal dan disimpan di `e2e/artifacts/result.json`; screenshot kegagalan di
`e2e/artifacts/fail-*.png`.
