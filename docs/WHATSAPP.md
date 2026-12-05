# Notifikasi WhatsApp

Backend mengirim WA untuk order customer lewat abstraksi provider
(`wavy-backend/src/modules/notification/whatsapp.provider.ts`, interface `sendWhatsApp(to, message)`).

## Env (`wavy-backend/.env`)

| Variabel | Isi |
|----------|-----|
| `WHATSAPP_PROVIDER` | `log` (default): pesan dicetak ke console backend + dicatat di `whatsapp_logs`, untuk demo tanpa token. `fonnte`: kirim lewat <https://fonnte.com>. |
| `FONNTE_TOKEN` | Token device Fonnte (dashboard Fonnte → Device → Token). **Rahasia**. Kosong dengan `fonnte` = kembali ke `log`. |
| `WEB_URL` | Dasar link di pesan (`<WEB_URL>/orders/<id>` dan `/orders/<id>/pay`). |

Migration: `bun scripts/migrate.ts` (`006_whatsapp_logs.sql`).

## Kapan dikirim

| Pesan | Pemicu | Syarat |
|-------|--------|--------|
| Instruksi bayar + batas waktu | `POST /orders` berhasil | customer memilih **Ya** di "terima notifikasi lewat WhatsApp"; order masih pending saat antrean jalan |
| Ringkasan order + nama pemegang + link e-ticket | `markOrderPaid` (Midtrans, simulasi, verifikasi manual) | pilihan **Ya**; dikirim setelah transaksi pelunasan commit |
| Kirim ulang e-ticket | tombol **Kirim ulang ke WhatsApp** (detail pesanan & tiket) → `POST /orders/:id/whatsapp/resend` | order lunas milik customer; maks 3x per 10 menit per order (`429 RATE_LIMITED`) |

Nomor tujuan = `orders.phone` (dinormalisasi `628xxxxxxxxx` saat checkout). Pesan tidak memuat NIK.

## Gagal kirim

Pengiriman tidak pernah menggagalkan order/pembayaran: hasilnya dicatat di `whatsapp_logs`
(`status` `sent`/`failed`, `error`, `provider`, `provider_ref`). Status terakhir tampil di bawah tombol kirim ulang
(`GET /orders/:id` → `whatsapp_last`).

```sql
SELECT order_id, template, status, error, created_at FROM whatsapp_logs ORDER BY id DESC LIMIT 20;
```
