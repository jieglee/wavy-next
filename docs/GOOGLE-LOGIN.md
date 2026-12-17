# Login Google — setup

Login Google di app mobile lewat **backend** (OAuth authorization code), jadi jalan juga di Expo Go tanpa client ID
Android/iOS. Alur:

1. App membuka `GET /api/v1/auth/google/start?redirect=<deep link app>` di browser dalam app.
2. Backend mengarahkan ke halaman pilih akun Google.
3. Google kembali ke `GET /api/v1/auth/google/callback`. Backend menukar code → id_token, membuat/memakai akun
   customer (email terverifikasi Google; nama & foto Google dipakai bila masih kosong), lalu kembali ke app
   membawa token. Akun baru tetap melewati **Lengkapi Profil**.

Redirect hanya diizinkan ke `wavy://`, `exp://` (Expo Go), atau halaman web Wavy (`WEB_URL`).

## 1. Google Cloud Console

1. Buka <https://console.cloud.google.com/> → buat project (mis. "Wavy").
2. **APIs & Services → OAuth consent screen**: tipe *External*, isi nama app (Wavy), email dukungan, email developer.
   Selama status *Testing*, tambahkan email yang boleh login di **Test users** (maks 100).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**
   - Authorized redirect URIs: `https://<URL-backend>/api/v1/auth/google/callback`
4. Salin **Client ID** dan **Client secret**.

Google hanya menerima redirect URI **https** (atau `http://localhost`), tidak bisa `http://192.168.x.x`. Jadi
backend harus punya URL https yang bisa dibuka dari HP:
- backend yang sudah di-deploy, atau
- tunnel saat demo, mis. `cloudflared tunnel --url http://localhost:8080` → `https://xxxx.trycloudflare.com`
  (URL ini berubah tiap dijalankan; daftarkan ulang di Google Cloud Console bila berubah).

## 2. Backend (`wavy-backend/.env`)

```
GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=xxxx
API_PUBLIC_URL=https://<URL-backend>        # tanpa /api/v1, harus sama dengan redirect URI di atas
```

Tanpa `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, tombol Google di app menampilkan "login Google belum diatur".

## 3. Mobile (`wavy-mobile`)

`EXPO_PUBLIC_API_URL` = `https://<URL-backend>/api/v1` (URL yang sama). Tidak ada client ID di app.

## Uji

1. Jalankan backend + app, ketuk **Lanjutkan dengan Google** di layar masuk.
2. Pilih akun Google (harus terdaftar sebagai Test user selama consent screen *Testing*).
3. Akun baru → Lengkapi Profil; akun lama → layar akses aman → tab Akun.
