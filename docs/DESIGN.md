# Wavy — Design System & Layout

> Pegangan visual untuk semua halaman. Tujuannya: setiap halaman terasa satu keluarga,
> dan tidak ada yang terlihat seperti template default.

## 1. Konsep: "Concert Spotlight"

Panggung gelap, satu sorot lampu. Konten utama selalu berada di "sorotan";
sisanya mundur ke gelap. Rasio warna **60-30-10**:

- **60%** — permukaan dasar (gelap di app, terang di auth/marketing)
- **30%** — permukaan sekunder (panel, card, sidebar)
- **10%** — aksen pink/magenta: CTA utama, status aktif, angka penting. Jangan dipakai untuk dekorasi.

## 2. Token warna

Audit menemukan **tiga set warna duplikat** dan banyak hex langsung di halaman.
Aturan fase 2:

1. Kumpulkan semua hex yang dipakai; petakan ke token di bawah (ambil nilai yang paling sering dipakai sekarang bila mirip).
2. Definisikan **satu kali** di `globals.css` sebagai CSS variable (format yang dipakai shadcn), expose lewat `@theme` Tailwind v4.
3. Ganti semua hex di halaman dengan token. Hex langsung di komponen = dilarang.

| Token | Peran | Arah nilai |
|---|---|---|
| `--background` | Dasar app (60%) | Hitam keunguan sangat gelap |
| `--surface` / `--card` | Panel & card (30%) | Sedikit lebih terang dari background, undertone ungu |
| `--surface-raised` | Popover, modal, card aktif | Satu tingkat di atas surface |
| `--border` | Garis | Putih ~8–12% opacity |
| `--foreground` | Teks utama | Off-white, bukan putih murni |
| `--muted-foreground` | Teks sekunder | Abu keunguan |
| `--primary` | Aksen 10% | Hot pink / magenta (nilai yang sudah dipakai sekarang) |
| `--primary-glow` | Gradient sorotan | Magenta → ungu, dipakai untuk "spotlight" |
| `--stage` | Hero banner app | Maroon/merah gelap yang sudah ada di app |
| `--success` / `--warning` / `--destructive` | Status order & tiket | Hijau, amber, merah — desaturasi sedikit agar tidak bertabrakan dengan pink |
| `--chart-1..5` | Seri chart Bklit | Turunan primary + ungu + 2 netral; harus terbedakan di dark mode |

Permukaan auth/marketing tetap: gradient pink-magenta-ungu dengan panel putih, teks hitam.

### 2.1 Nilai final token (fase 2, branch `feat/design-foundation`)

Didefinisikan sekali di `wavy-next/src/app/globals.css`, di-expose lewat `@theme inline`
(`bg-primary`, `text-muted-foreground`, `border-border`, dst.).

- **`:root` (terang)** = tema yang dipakai halaman sekarang. Nilainya diambil dari hex yang paling sering dipakai, supaya tampilan tidak berubah.
- **`.dark` ("Concert Spotlight")** = arah nilai di tabel atas. Aktif lewat class `.dark` pada ancestor. Saat ini belum dipakai halaman mana pun (shell admin & scan memakai tema terang).
- Token turunan (`--card-foreground`, `--popover`, `--chart-*`, dll.) dideklarasikan ulang di `:root, .dark`, jadi area `.dark` ikut memakai nilai gelap.

| Token | `:root` (terang) | `.dark` | Catatan |
|---|---|---|---|
| `--background` | `#FFFFFF` | `#14131C` | `.dark` = latar admin yang sudah ada |
| `--foreground` | `#1B1A3A` | `#F4F2F8` | |
| `--surface` | `#FAFAF8` | `#211F2B` | `.dark` = stop gradient poster yang sudah ada |
| `--surface-raised` | `#FFFFFF` | `#2B2937` | `--popover` = `--surface-raised` |
| `--card` | `#FFFFFF` | = `--surface` | Di terang, card putih di atas putih + border |
| `--muted` | `#F0EFF7` | `#2B2937` | Chip, tab, latar sekunder (= `wavy-surface` lama). `--secondary`/`--accent` = `--muted` |
| `--muted-foreground` | `#6E6B80` | `#A19DB3` | |
| `--border` | `#EDEBF2` | `rgb(255 255 255 / 0.1)` | |
| `--input` | `#D8D5E8` | `rgb(255 255 255 / 0.16)` | Border input/hover (token standar shadcn) |
| `--ring` | = `--primary` | = `--primary` | |
| `--primary` | `#FF5470` | `#FF5470` | `--primary-foreground` `#FFFFFF` |
| `--primary-glow` | `#7C3AED` | `#8B5CF6` | Pasangan gradient `from-primary to-primary-glow` |
| `--stage` | `#10191D` | `#10191D` | Lihat catatan di bawah |
| `--success` | `#047857` | `#34D399` | |
| `--warning` | `#B45309` | `#FBBF24` | Badge pending, peringatan. Nilai terang digelapkan dari `#D97706` agar teks lolos kontras AA |
| `--destructive` | `#DC2626` | `#F87171` | |
| `--info` | `#2563EB` | `#60A5FA` | Ikon/teks informasi (bukan link, bukan CTA) |
| `--info-foreground` | `#FFFFFF` | `#14131C` | Teks di atas latar `--info` solid |
| `--info-subtle` | `#EFF6FF` | `rgb(96 165 250 / 0.14)` | Latar chip/banner informasi (countdown, kategori, pencarian trending, banner checkout) |
| `--chart-1` | = `--primary` | = `--primary` | |
| `--chart-2` | = `--primary-glow` | = `--primary-glow` | |
| `--pastel-blue` / `-yellow` / `-green` / `-peach` | `#EAF2FF` / `#FFF6DA` / `#E6F6EC` / `#FFEDE4` | warna yang sama, alpha 0.12 | Latar kartu fitur di `/creator` |
| `--starburst` | `#FF8A3D` | `#FF9A57` | Dekorasi bintang oranye di banner guidebook `/creator` |
| `--highlight` / `--highlight-foreground` | `#FFE27A` / `#1B1A3A` | `#FFD95A` / `#14131C` | Bar kuning sisa waktu pemesanan di checkout (Pilih Tiket & Detail Pesanan) |
| `--chart-3` | `#FF9AAE` | `#FFB3C1` | Turunan primary, lebih muda |
| `--chart-4` | = `--muted-foreground` | = `--muted-foreground` | Netral |
| `--chart-5` | = `--foreground` | = `--foreground` | Netral |
| `--radius` | `0.5rem` | | `rounded-sm/md/lg/xl` = 4/6/8/12px, sama dengan default Tailwind |

Variabel chart Bklit (`--chart-background`, `--chart-grid`, `--chart-label`, tooltip, dll.) merujuk ke token di atas.

**Catatan `--stage`:** tabel arah nilai menyebut "maroon yang sudah ada di app". Ternyata hero yang dipakai sekarang (detail konser) berwarna `#10191D` (hitam kehijauan). Maroon (`#8B0000`/`#2B0000`) hanya muncul di gradient placeholder poster. Nilainya dibiarkan `#10191D` agar hero tidak berubah. Perlu diputuskan apakah hero memang mau dibuat maroon.

### 2.2 Pemetaan hex lama → token

Kelas token lama (tiga set) juga sudah dimigrasikan:
`wavy-text-primary`/`off-white`/`plum-black`/`dark-plum` → `foreground`,
`wavy-text-secondary`/`lavender-gray`/`abu-ungu` → `muted-foreground`,
`wavy-surface`/`graphite-plum` → `muted`, `wavy-bg`/`white-pure` → `background` (`text-wavy-bg` di atas aksen → `primary-foreground`),
`wavy-border`/`border-dark`/`border-hangat` → `border`, `wavy-accent`/`coral-spotlight` → `primary`, `coral-gelap` → `destructive`.
`ivory`, `lime-pucat`, dan `olive-gelap` tidak dipakai, jadi dihapus.

Hex yang mirip dipetakan ke token dengan opacity Tailwind (`/80`, `/70`, ...). Di atas latar putih hasilnya hampir sama persis dengan hex aslinya.

| Hex lama | Token | | Hex lama | Token |
|---|---|---|---|---|
| `#1B1A3A` `#1B1A24` `#111827` `#1F2937` `#111111` `#14121A` `#1A2B4C` `#1D1B24` | `foreground` | | `#FF5470` | `primary` |
| `#374151` `#3D3D3D` | `foreground/85` | | `#FFE4EA` | `primary/15` |
| `#4B5563` `#4A4757` | `foreground/80` | | `#7C3AED` | `primary-glow` |
| `#6E6B80` `#6B6875` `#6B7280` `#6B6673` | `muted-foreground` | | `#EF4444` `#DC2626` `#991B1B` `#E63950` | `destructive` |
| `#8B889C` | `muted-foreground/80` | | `#FEF2F2` `#FEE2E2` | `destructive/10` |
| `#9CA3AF` `#9AA0A6` | `muted-foreground/70` | | `#FECACA` | `destructive/30` |
| `#D1D5DB` (teks) | `muted-foreground/40` | | `#065F46` | `success` |
| `#EDEBF2` `#E5E7EB` `#E6E4F0` `#F0F0F4` `#EEEEF2` `#E8E3F2` `#E5E1DA` | `border` | | `#ECFDF5` | `success/10` |
| `#F3F4F6` `#F0EFF7` (sebagai garis) | `border` | | `#10191D` | `stage` |
| `#F3F4F6` `#F0EFF7` (sebagai latar) | `muted` | | `#14131C` (shell admin) | `.dark` + `background` |
| `#D1D5DB` `#D8D5E8` `#D4CFE6` (garis) | `input` | | `#FFFFFF` (`color="#fff"` ikon) | `var(--primary-foreground)` |
| `#FAFAF8` `#FDFCFB` `#F8F8FA` `#F9FAFB` `#FCFCFD` `#FAFAFF` | `surface` | | | |

Di inline style, konstanta JS, atribut SVG, dan stop gradient, hex yang nilainya sama persis dengan token diganti `var(--token)`.

### 2.3 Biru, lime, dan palet Tailwind (keputusan lanjutan fase 2)

- **CTA, tab aktif, dan link teks memakai `--primary`**, termasuk "Beli Tiket", tombol follow/ingatkan/ulasan, link T&C (`.tnc-html a`), dan link deskripsi. Semua varian biru sudah dihapus: `#1E40AF` `#1A4BDE` `#1E3A8A` `#0F56FF` `#1A2E6B` `#2B5CFF` `#1A3AB8` `#0B46D9` `#3B82F6`.
  - Judul/ikon navy non-link (`#1A2E6B`, `#1E3A8A`) → `foreground`.
  - Glow/gradient dekoratif biru → `primary-glow`.
  - Shadow kartu biru `rgba(30,64,175,…)` → `color-mix(var(--foreground) …)`.
- **Latar biru muda (`#EFF6FF`, `#DBEAFE`) dan banner lime checkout (`#C6FF5C`) → `--info-subtle`.** Ikon/teks biru di dalam chip itu → `text-info`.
- **Kelas palet Tailwind sudah diganti token**, mengikuti badge status §6:

| Palet lama | Token |
|---|---|
| `gray-50` / `100` / `200` (latar) | `surface` / `muted` / `border` |
| `gray-300` (teks) · `gray-300` (garis) | `muted-foreground/40` · `input` |
| `gray-400` · `gray-500/600` · `gray-700` · `gray-800` | `muted-foreground/70` · `muted-foreground` · `foreground/85` · `foreground` |
| `amber-*` | `warning` (`50`→`/5`, `100`→`/10`, `200`→`/30`) |
| `emerald-*`, `green-*` | `success` (pola opacity sama) |
| `red-*`, `rose-*` (state error) | `destructive` (pola opacity sama) |
| `blue-50` / `blue-600` | `info-subtle` / `info` |
| `purple-50` / `purple-600` | `primary-glow/10` / `primary-glow` |
| `pink-50` | `primary/5` |
| `hover:bg-*-700` | `hover:bg-<token>/90` |

  Area di dalam scope `.dark` (saat ini belum ada) memakai nilai gelap: shade `-300/-400` di sana jadi token yang sama, dan otomatis memakai nilai gelapnya (`--success` gelap = emerald-400, `--destructive` gelap = red-400).

### 2.4 Pengecualian yang diizinkan (boleh tetap hex)

| Hex | Dipakai untuk | Lokasi |
|---|---|---|
| `#FFB800` | Bintang rating (termasuk bekas `amber-400` di review) | `concert-reviews`, `concert-review-modal` |
| `#FF8A65` `#FF3B30` `#FF7A7A` `#7AA8FF` `#7FC4A0` | Aksen bar per negara | `landing/discover-countries` (section "Jelajahi Event di Kotamu") |

Di luar daftar ini, hex di halaman dilarang.

### 2.5 Poster tanpa gambar

Semua poster/banner event yang kosong (atau gagal dimuat) memakai satu komponen: `EventPoster` / `PosterFallback` di `src/components/concerts/event-poster.tsx`.

- Latar: `bg-linear-to-br from-stage to-primary-glow` (token, tanpa hex).
- Isi: judul event (`font-display`, `text-primary-foreground`) rata kiri-bawah; ukuran `sm` (thumbnail kecil) hanya memuat inisial.
- Dipakai di: kartu konser, "Event untuk kamu", featured events, lineup landing, hasil pencarian, featured picks, hero & banner checkout, daftar event portal admin, detail order.
- Slide promo tanpa gambar (`landing/promo-carousel`) memakai gradient dari `stage`, `primary`, `primary-glow`.

**Poster (portrait) & banner (landscape).** Event punya `poster_url` (disarankan 1080×1350, 4:5) dan `banner_url`
(disarankan 1920×1080, 16:9), keduanya opsional. Bingkai gambar event memakai `EventArtwork` (file yang sama) dengan
`ratio` bingkai: rasio asli gambar diukur di browser, gambar yang paling cocok dipakai, dan `object-cover` hanya kalau
potongannya kecil (±15%). Selain itu gambar tampil utuh (`object-contain`) di atas latar blur gambar yang sama —
tidak ada poster/banner yang terpotong. Rasio yang dipakai: kartu konser 4:5, kartu daftar konser 2.26:1, detail konser
di HP 16:9, detail konser desktop 520×252, strip checkout 4:1, thumbnail pencarian 5:3, featured picks 2:1,
daftar event admin 16:7, detail order 3:4.

**Poster di hero detail konser** (`concert-hero.tsx`; dipakai `/[locale]/concerts/[id]` dan pratinjau Backstage):

- Desktop (`lg`): bingkai tetap 520×252 di kolom kanan, **menempel ke tepi bawah hero** (`self-end`, jarak 0, tanpa
  latar hero di bawahnya) sehingga poster langsung bertemu baris tab/Beli Tiket di bawah hero. Sudut atas membulat
  (`rounded-t-xl`), sudut bawah siku karena menyatu dengan tepi hero.
- Hero hanya punya padding atas (24px); tinggi minimum 300px, jadi untuk judul pendek ada ruang 48px di atas poster.
  Kolom teks di tengah secara vertikal dengan padding atas/bawah sendiri (24px).
- Judul panjang memanjangkan hero; poster tetap di tepi bawah (ruang ekstra jatuh di atas poster), untuk rasio gambar
  apa pun (portrait, landscape, persegi, lebar, tanpa gambar).
- HP & tablet (< `lg`): satu kolom — gambar 16:9 di atas (sudut membulat semua), info event di bawahnya, hero
  ber-padding atas & bawah. Gambar sengaja tidak ditempel ke bawah di sini: di satu kolom ia akan terpisah dari judul
  dan terdorong ke bawah lipatan layar; gambar pertama lalu judul tetap urutan baca yang paling jelas.

Gradient placeholder hex lama (`#7DD3E8`, `#8B0000`, `#211F2B`, `#C084FC`, dst.) sudah dihapus. Keputusan `--stage` maroon atau tidak (catatan §2.1) masih terbuka.

Komponen vendor Bklit (`src/components/charts/gradients.tsx`) berisi preset gradient hex dari registry. Preset ini tidak dipakai dan sengaja dibiarkan.

### 2.7 Token venue 3D (`--venue-*`)

Halaman pilih venue (`/[locale]/concerts/[id]/venue`) selalu gelap, jadi token venue bernilai **sama di mode terang
dan gelap**. Didefinisikan di `src/app/globals.css` dan dipetakan ke Tailwind lewat `@theme` (`bg-venue-1`,
`text-venue-5`, …). Hanya dipakai di komponen `src/components/venue/*`; halaman lain tetap memakai token §2.1.

| Token | Nilai | Dipakai untuk |
|---|---|---|
| `--venue-1` | `#FF4FA3` pink | Kategori ke-1 |
| `--venue-2` | `#FF3B4E` merah | Kategori ke-2 |
| `--venue-3` | `#FF8A26` oranye | Kategori ke-3 |
| `--venue-4` | `#FFD43B` kuning | Kategori ke-4 |
| `--venue-5` | `#22D3C5` toska | Kategori ke-5 |
| `--venue-6` | `#A66BFF` ungu | Kategori ke-6 |
| `--venue-sky` | `#1A1636` | Dasar campuran lantai/kursi/kabut scene 3D, campuran warna kursi ditahan |
| `--venue-haze` | `#8E86C9` | Kabut, section tanpa kategori, section habis |
| `--venue-backdrop-top` / `-mid` / `-bottom` | `#16123A` / `#1E1648` / `#0F1838` | Langit di luar stadion: gradasi indigo → ungu → biru (tekstur `scene.background`, ikut di pratinjau dari kursi) |
| `--venue-glow-pink` / `-blue` | pink / biru alpha ~0.15 | Cahaya lembut di langit: pink atas & kiri bawah, biru kanan bawah |
| `--venue-panel` | `#191838` navy | Tidak dipakai lagi untuk DOM: header, panel kategori, pil, tooltip, minimap halaman venue putih (`.venue-theme` mengganti `--stage` jadi `background`, teks `foreground`) |
| `--venue-ground` | `#0D0B22` navy sangat gelap | Lantai terjauh di luar taman, menyatu dengan kabut & langit |
| `--venue-grass` / `-grass-dark` / `-grass-light` | hijau redup (malam) | Tanah taman bergradasi & halaman rumput antara plaza dan jalan lingkar |
| `--venue-tree` / `-tree-dark` / `--venue-conifer` / `--venue-trunk` / `--venue-hedge` | hijau daun / cemara / kayu | Pohon bulat, cemara, batang, pagar tanaman di tepi plaza |
| `--venue-plaza` / `--venue-asphalt` / `--venue-water` / `--venue-lamp` | batu hangat / aspal / biru kolam / kuning hangat | Plaza & jalan setapak / jalan lingkar / kolam & air mancur / lampu taman, genangan cahaya & garis jalan |

Luar stadion = taman malam yang hidup (outdoor.tsx + outdoor-life.tsx): plaza berpagar tanaman, empat jalan setapak berderet pohon & lampu dengan genangan cahaya, rumpun pohon, kolam dengan air mancur & petak bunga, sabuk hutan di tepi, pengunjung berjalan di plaza & jalan setapak, mobil melaju di jalan lingkar (diam bila prefers-reduced-motion). Dinding depan & belakang tribun digelapkan (warna verteks) supaya yang menonjol tribun berwarna kategori; blok floor dibingkai garis `--venue-4`; penonton & lightstick diwarnai warna kategori section bercampur putih. Atap cincin ala Camp Nou: membran tembus cahaya berpola bantalan yang menaungi seluruh tribun dari tepi luar sampai tepi lapangan, tengahnya terbuka; lampu LED di tepi dalam & luar (putih hangat di mode biasa, berganti warna kategori di mode konser, membran ikut menyala). Disembunyikan saat memilih kursi di satu section.

Aturan:

- **Luar stadion** (`outdoor.tsx`): rumput melingkar, plaza beton di kaki stadion, jalan lingkar aspal bergaris tepi,
  8 jalan setapak lurus ke luar, pohon (low-poly, jumlah ikut kualitas), lampu jalan menyala di sisi luar jalan, dan
  gedung rendah berjendela menyala di pinggir. Tanpa raycast, posisi deterministik.
- **Penonton** (`Audience` di `seat-models.tsx`): setiap kursi/area yang terisi (kursi terjual, kepadatan section,
  section habis) diisi orang low-poly (badan + kepala) yang memegang lightstick dengan ujung menyala pink/putih/ungu;
  di mode konser cahaya lightstick beranimasi tetap di ujung yang sama (`stickTip`). Kursi berpenonton tetap berwarna
  kategori (digelapkan 45%), permukaan section memakai 78% warna kategori supaya tiap section terbaca dari jauh.

- **Warna kategori** diberikan berurutan sesuai urutan kategori dari API (`CATEGORY_TOKENS` di
  `src/lib/venue/colors.ts`); kategori ke-7 dan seterusnya mengulang dari `--venue-1`. Warna yang sama dipakai di peta
  3D, peta mini 2D, daftar kategori, legenda harga, dan titik kategori di bar info kursi, jadi satu kategori selalu
  satu warna.
- three.js butuh warna nyata, jadi scene membaca token lewat `getComputedStyle` (`readVenuePalette`) saat runtime.
  Kode 3D tidak boleh berisi hex; variasi (lebih gelap, lebih pudar, campuran) dibuat dengan `lerp` antar token.
- **Status kursi** tidak memakai token venue: tersedia = warna kategori, dipilih (belum ditahan) = `--primary` dicampur
  putih, kamu tahan = putih, ditahan orang lain = `--warning` dicampur `--venue-sky`, terjual = abu gelap dari
  `--muted-foreground`. Titik legenda di panel memakai `bg-success`, `bg-primary`, `bg-warning`,
  `bg-muted-foreground`, `bg-background`.
- **Mode konser** (lightstick, layar LED, lampu sorot, laser, kabut) memakai warna tema event (`--primary`,
  `--primary-glow`) dan warna kategori; tidak ada warna tambahan di luar tabel ini.
- Teks di atas scene memakai `text-white` / `text-white/70` di atas panel `bg-stage/80–95` (kontras cukup di semua
  sudut kamera). Pink (`--primary`) hanya untuk aksi utama (Tahan kursi, Lanjut) dan status "dipilih".
### 2.6 Dasbor akun pelanggan (kaca bening)

Shell `src/components/account/account-shell.tsx` untuk `/home`, `/tickets`, `/orders`, `/me`, `/settings`.
Tema terang/gelap/sistem dipasang sebagai class `.dark` di akar shell saja (halaman publik tidak berubah).

- **Warna** (sama dengan app mobile, `wavy-mobile/src/theme/tokens.js`): putih bersih, teks `foreground`, garis
  `border` tipis. Pink `primary` hanya aksen kecil (ikon menu aktif, badge, chip "x hari lagi", bar progres); tombol
  aksi = biru `info` (sama dengan tombol biru app); satu warna gelap = `--navy` `#1C2654` (pita navy detail event app).
  Gelap = token `.dark` biasa (`#14131C`), bukan biru royal. Tanpa gradien, tanpa bayangan berwarna, tanpa dekorasi.
- **Token** (`globals.css`, nilai terang & gelap): `--shell` + `--shell-border` + `--shell-hover` (sidebar & bottom
  bar), `--glass` + `--glass-edge` + `--glass-border` (kartu), `--wallpaper-from/to` (latar polos), `--sidebar-bg`
  (= `background`), `--navy`. `--brand-indigo(-deep)` dan `--deco-ring/-disc` tinggal alias/transparan untuk kompatibilitas.
- **Wallpaper** (`.account-wallpaper`): polos `background`, tanpa cincin/cakram.
- **Sidebar** desktop putih (gelap: `background`) dengan border kanan; item aktif = `bg-muted` + teks tebal + ikon pink,
  hover = `shell-hover` (abu tipis). Badge pink. Bottom bar HP sama.
- **Kartu "Konser berikutnya"** = satu-satunya kartu berwarna: `bg-navy` polos, teks putih, chip "x hari lagi" pink,
  tombol QR biru `info`, Detail = outline putih. Tanpa bentuk dekorasi.
- **Tombol aksi** di dasbor (Simpan profil, Jelajahi konser, bayar/lihat di detail pesanan) = `bg-info`; pilihan aktif
  (jenis kelamin) = `border-info bg-info-subtle text-info`.
- **Statistik**: bar progres pink (tiket aktif), kuning (menunggu bayar), biru `info` (artis, pesanan).
- **Kaca natural, sama rata**: semua permukaan (kartu, tiket, daftar pesanan, detail pesanan/tiket, header search &
  lonceng, sidebar, bottom bar, sheet Akun) memakai `glassSurface`/`glassCard` dari `account-ui.tsx`: `bg-glass`
  semi-transparan + `backdrop-blur-2xl` + tepi `glass-edge` + bayangan lembut. Tidak ada kartu solid `bg-card` di
  dasbor. Overlay (command palette, notifikasi, popup kalender) lebih pekat (`bg-popover`) supaya teks tetap terbaca.
- **Sidebar** (≥ `lg`): menempel di kiri, setinggi layar (`inset-y-0 left-0`), `.account-sidebar` + border kanan hairline.
  Logo di atas (toggle ‹/› di sampingnya; di mode rail di bawah logo), menu mulai dari atas, kartu user di bawah
  (avatar + nama/email + tombol Keluar). Dua mode dengan spring: rail 64px (ikon, badge di pojok ikon, separator antar
  grup, tooltip) dan panel 256px (judul grup kapital kecil, badge pil). Mode hanya diganti lewat tombol ‹/› di sidebar
  (tidak ada pilihan Sidebar di Pengaturan); pilihan tetap disimpan (`wavy_sidebar_collapsed` + preferensi akun).
  Item aktif = `bg-muted` + teks tebal + ikon `primary`, hover = `shell-hover`.
- **Satu pintu per fungsi**: search hanya kapsul di header halaman (tanpa chip ⌘K; pintasan ⌘K/Ctrl+K tetap jalan), notifikasi hanya lonceng di header halaman,
  Profil & Pengaturan hanya di grup Akun. Tidak ada menu "…" di kartu user.
- **< `lg`**: bottom tab bar menempel di bawah (border atas, safe-area), 5 tab: Beranda, Tiket, Pesanan, Konser, Akun.
  Tab Akun (avatar) membuka sheet dari bawah: kartu user, Profil, Pengaturan, Keluar.
- **Kartu konten**: radius 18px, `glassCard`.
  Muncul bertahap (stagger 50 ms); halaman berganti dengan fade + geser 8px (`(account)/template.tsx`).
- **Header halaman** (`AccountPageHeader`): judul 28px semibold (24px di HP) + subjudul abu; kanan search kapsul kaca
  (di HP tombol ikon; membuka command palette) dan tombol bulat notifikasi.
- **Command palette**: ⌘K / Ctrl+K di seluruh dasbor; konser (GET `/concerts?q=`) + halaman, panah/Enter/Esc.
- **Status pesanan**: Bklit `BarChart` horizontal stacked, warna `--primary` lunas, `--warning` menunggu,
  `--chart-4` kedaluwarsa & batal, `--chart-3` refund; jumlah di legenda chip.
- **Aksesibilitas**: `MotionConfig reducedMotion="user"`; `prefers-reduced-transparency` → varian
  `reduce-transparency:` membuat sidebar, bottom bar & kartu solid tanpa blur.
- **Profil** (`/me`, gaya Apple ID): kartu identitas (foto 96–112px, nama, email) di kiri mulai `xl` (sticky), di
  atas pada layar lebih sempit; grup isian di kanan: Nama, Data diri, Kontak (WhatsApp), Identitas (NIK tersamar).
  Tiap grup = `InsetGroup` dengan tombol Simpan sendiri (aktif hanya kalau ada perubahan) dan status "Tersimpan".
  Field: label 160px di kiri (≥ `sm`), kotak radius 10px. Validasi = aturan checkout (`lib/checkout-schema`).
- **Pengaturan** (`/settings`, gaya System Settings): `InsetGroup` (judul 13px abu di luar kartu, baris dipisah
  hairline `glass-border`), `Segmented` untuk tema/bahasa, `MacSwitch` (track `success` saat menyala, kenop
  selalu terang) untuk notifikasi dalam matriks jenis × saluran (Pesanan/Pengingat × WhatsApp/Email). Perubahan
  langsung tersimpan ke akun; gagal = kembali ke nilai lama + pesan error, tanpa toast sukses.
- **Tiket Saya & Pesanan**: header halaman yang sama; kartu tiket & daftar pesanan `glassCard` (lubang sobekan tiket = `wallpaper-from`); filter pesanan = segmented control dengan jumlah.
- **Keluar**: tombol Keluar selalu merah (`text-destructive`, hover `destructive/10`) di sidebar, sheet, Pengaturan,
  dropdown navbar, Backstage, dan app mobile.
- **Tanggal lahir** (`BirthDatePicker`): popup dirender lewat portal `fixed` (tidak terpotong kartu, ikut tema
  dasbor), membuka ke atas kalau ruang bawah sempit.
- **Preferensi**: tema, bahasa, sidebar, dan notifikasi tersimpan di akun (`/me/preferences`). Tema & sidebar
  disalin ke localStorage supaya halaman langsung benar; bahasa akun dipakai sekali per sesi tab.

## 3. Tipografi

| Font | Dipakai untuk |
|---|---|
| **Space Grotesk** | Display & heading (judul konser, angka besar dashboard) |
| **Inter** | Body, form, tabel |
| **IBM Plex Mono** | Harga, kode order, kode tiket, timestamp, label kecil uppercase |

- Skala: 12 / 14 / 16 / 20 / 24 / 32 / 48 / 72 (desktop hero boleh lebih).
- Heading pakai tracking sedikit rapat (-0.02em); label mono pakai uppercase + tracking lebar.
- **Baseline grid 4px**: semua spacing & line-height kelipatan 4.

## 4. Grid system per halaman

Setiap halaman memakai satu grid system utama yang **sengaja terlihat**. Grid dasar: 12 kolom, gutter 24px (desktop) / 16px (mobile), margin 16–24px mobile.

### Publik & customer

| Halaman | Grid | Komposisi |
|---|---|---|
| Landing — hero | **Axial** | Satu sumbu vertikal di tengah = sorot lampu. Judul, tanggal, CTA berjajar di sumbu itu. |
| Landing — lineup / konser unggulan | **Diagonal** | Card poster tersusun miring mengikuti arah sorotan; saat scroll bergerak horizontal. |
| Landing — cara beli / fitur | **Modular** | Bento 3×2, satu modul besar untuk poin utama. |
| Browse konser | **Modular** | Grid kartu poster 4 → 2 → 1 kolom; filter ala LOKET di atas: **Semua Tipe** (11 tipe `event_type`, ikon kecil berlatar pink/biru/ungu bergantian, titik di kanan untuk yang terpilih), Semua Format, **Semua Lokasi** (kotak "Cari kota" + Semua Lokasi, Event Online, kota dari venue; ikon pin), Tanggal, Harga, Urutkan. Selama popup filter terbuka halaman dikunci (tidak ikut tergulir) dan daftar memakai `overscroll-contain`. |
| Detail konser | **Hierarchical** | Poster besar dominan (kiri, 7 kolom), info + lineup di bawahnya; **kartu tiket sticky** di kanan (5 kolom). Mobile: poster → info → bar beli sticky di bawah layar. |
| Checkout | **Column** | 2 kolom: form (8) + ringkasan order sticky (4). Mobile: ringkasan jadi bar bawah yang bisa dibuka. |
| Tiket saya | **Modular** | Kartu tiket berbentuk tiket fisik (sobekan/perforasi), 3 → 1 kolom. |
| Detail tiket (QR) | **Axial** | QR di tengah sumbu, info di atas/bawah, garis perforasi horizontal. Layar penuh di mobile. |
| Riwayat order | **Baseline** | Daftar rapat berirama 4px; tanggal & kode mono rata kiri, status & total rata kanan. Mobile: tiap baris jadi card. |
| Profil / level | **Radial** | Progress level sebagai ring di tengah, statistik mengelilingi. |

### Backstage (`/backstage`, EO & admin — v3)

Satu portal untuk EO dan admin; menu ditentukan role (PLAN-v3 "Pembagian menu"). Shell `BackstageShell`: sidebar kiri
berkelompok (Platform — admin saja; Kelola event; Akun) di desktop, header + **drawer** menu di HP. Header halaman:
judul Space Grotesk + aksi utama kanan (`AdminPageHeader`). Admin punya **filter EO** (`OrganizerFilter`) di header
Dashboard, Daftar event, Artis, Staff, Rekap data. Pintu masuk: `/creator/login` (EO) dan `/admin/login` (admin);
`/admin/*` lama dialihkan ke `/backstage/*`.

| Halaman | Grid | Komposisi |
|---|---|---|
| Dashboard | **Modular** (bento) | KPI 6 tile (pendapatan & tiket dengan tren 7 hari, pending, check-in, event tayang, sisa kuota) → penjualan per hari (8) + kuota terisi radial (4) → order terbaru (12) |
| Dashboard platform (admin) | **Modular** | KPI 10 tile (+ EO aktif/menunggu, staff aktif) → pendapatan per hari, kuota, event terlaris, order per status, order terbaru |
| Daftar event | **Modular** | Tab Akan datang / Berakhir / Draft, cari, filter status penjualan (+ EO untuk admin); kartu banner 16:7, tanggal, lokasi, bar kuota, tombol "Kelola event" |
| Buat/edit event | **Column** | Tab Informasi umum (EO pemilik untuk admin, judul, headliner, kategori, banner 16:9 & poster 4:5 — unggah Cloudinary atau URL, petunjuk ukuran & peringatan orientasi) / Jadwal & lokasi / Penjualan; pratinjau kartu sticky 4 kolom. Setelah simpan → Kategori tiket dengan ajakan "Tambah kategori tiket" |
| Ruang kerja event `/backstage/events/[id]/*` | **Column** 3 + 9 | Header (badge status, judul, tanggal, lokasi, EO, aksi Pratinjau / Publish / Tutup / Buka lagi) + sub-sidebar berkelompok: Event (Ringkasan, Deskripsi, Galeri, Kategori tiket, S&K, Line up, Pengaturan), Penjualan (Statistik, Daftar transaksi), Pengunjung (Statistik, Pemilik tiket), Validasi (Statistik check-in, Scan QR), Staff. < lg: sub-sidebar jadi baris tab bergulir |
| Kategori tiket | **Baseline** | Tabel No, Nama, Harga, Terjual/Kuota, toggle Aktif (`role="switch"`), Periode penjualan, Aksi; form di `<dialog>`; < md kartu |
| Deskripsi / S&K | **Column** 2 kolom (xl) | Editor (Tiptap: paragraf, tebal, miring, list, link / kelompok berjudul + poin) kiri, pratinjau dengan komponen halaman pelanggan kanan |
| Galeri | **Modular** | Grid 2→4 kolom, nomor urut, naik/turun, hapus; unggah banyak / URL |
| Pratinjau | Layar penuh | Komponen yang sama dengan `/concerts/[id]` (hero, deskripsi, galeri, tiket, S&K, artis, line up), `inert` |
| Statistik penjualan / pengunjung / check-in | **Modular** | KPI 4 tile → chart Bklit (area per hari, bar per kategori / per jam) + tabel; daftar scan ganda (kartu warning) |
| Daftar transaksi / Rekap data | **Baseline** | Antrian + panel detail (drawer di HP) untuk verifikasi/refund; Rekap: pilih event + unduh XLSX/CSV |
| Scan QR (web) | **Axial** | Tab Kamera / Input kode; hasil besar VALID (success) / SUDAH DIPAKAI (warning) / TIDAK VALID (destructive) |
| Staff | **Modular** | Kartu staff (status, jumlah scan, event tugas, aksi); penugasan per event: daftar ditugaskan ↔ staff tersedia |
| Verifikasi EO (admin) | **Baseline** | Tab per status dengan jumlah, cari; panel detail + aksi setujui / tolak & tangguhkan dengan alasan |
| Pengguna (admin) | **Baseline** | Tab EO / Pelanggan / Staff; tabel → kartu di HP |
| Login EO/admin, Daftar EO | **Column** | Panel foto kiri (desktop) + form kanan (`BackstageAuthLayout`); daftar EO: progres 3 tahap (Data EO → Verifikasi → Ditinjau) |

### App mobile — mode staff (petugas gate)

Masuk dari link "Masuk sebagai petugas" di login pelanggan. Tab: Event tugas, Riwayat, Akun. Layar event: data tiket
di HP (unduh/perbarui), statistik, status sinkron, "Mulai scan". Layar scan layar penuh di atas `--stage`: kamera +
bingkai, tab Kamera/Input kode, panel hasil besar `bg-success` / `bg-warning` / `bg-destructive` dengan teks
`primary-foreground`, ikon 64px, getar + bunyi. Banner `info-subtle` saat perlu login ulang, `destructive/10` saat akun nonaktif.

### Web — mode staff (`/staff`, petugas gate)

Masuk dari link "Masuk sebagai petugas" di login pelanggan → `/staff/login` (`BackstageAuthLayout`). Shell `StaffShell`:
header tipis (logo, chip "Petugas gate" `bg-stage`, nama petugas + EO); navigasi Event tugas / Riwayat / Akun di header
(desktop) dan bar bawah (HP). Event tugas: **Modular** kartu banner 16:7 + progres check-in + "Mulai scan". Halaman event:
**Column** 5 + 7 — info & KPI kiri, `ScanStation` (komponen yang sama dengan Scan QR Backstage) kanan. Riwayat: **Baseline**.

### Login customer

Satu alur, tiga langkah di kartu yang sama: email → OTP 6 kotak (muat di 360px, label per digit) → isi nama
(hanya akun baru). Tidak ada halaman daftar terpisah; mobile (`wavy-mobile`) memakai alur yang sama.

## 5. Dashboard & chart (Bklit)

- Semua chart pakai komponen dari **Bklit UI** (butuh `shadcn init` dulu — fase 2, branch terpisah). Cek registry Bklit untuk komponen yang tersedia; jangan campur library chart lain.
- Warna chart **hanya** dari `--chart-1..5`.
- Angka KPI: Space Grotesk besar + label IBM Plex Mono kecil uppercase + delta (naik/turun) berwarna status.
- Usulan chart: penjualan per hari (area/line), pendapatan per kategori tiket (bar), kuota terisi (radial), check-in vs terjual (bar/progress).
- Tiap chart wajib punya state **loading** (skeleton), **kosong** (pesan + CTA), dan **error** (pesan jelas, tombol coba lagi).

## 6. Komponen & detail

- Radius: 12px card, 8px input/tombol, full untuk badge/pill.
- Card: background `--surface`, border `--border`, tanpa shadow tebal. Card aktif/disorot boleh glow tipis `--primary-glow`.
- Badge status order/tiket: pending (`bg-warning/10 text-warning`), paid (`bg-success/10 text-success`), expired & cancelled (`bg-muted text-muted-foreground`), ditolak & refund (`bg-destructive/10 text-destructive`). Teks mono uppercase.
- Tabel → card list di bawah breakpoint `md`.
- Ikon: satu set saja (yang sudah dipakai di project).
- Aset gambar/video situs (banner, ilustrasi, logo pembayaran, negara, video) tidak di `public/`, tapi di Cloudinary
  `wavy/site/<folder>/<nama>`; pakai `siteImage("banner/lulu")` / `siteVideo("event4u")` dari `src/lib/site-assets.ts`.
  Banner landing (`discover-highlights.tsx`, rasio 3:1): Tiket on sale, BTS, Tampilkan eventmu (→ `/creator`).

## 7. Motion

- **App (dashboard, form, tabel):** halus dan cepat — 150–250ms, fade/slide kecil. Tidak ada animasi scroll berat.
- **Landing (fase 5):** scroll-driven ala portfolio Jeffrey — ganti AOS dengan framer-motion (`useScroll`/`useTransform`) + smooth scroll (Lenis). Ide: hero yang di-pin dengan sorot lampu yang menyempit saat scroll, lineup bergerak horizontal di section diagonal, kartu tiket "tersobek" saat masuk viewport, angka statistik menghitung naik.
- Selalu hormati `prefers-reduced-motion`.

## 8. Anti-template checklist (cek sebelum PR)

- [ ] Tidak ada hex langsung atau kelas palet Tailwind (`gray-*`, `amber-*`, …); semua dari token, kecuali pengecualian §2.4 (dan gradient §2.5 sampai fase 3)
- [ ] Pink hanya untuk aksen (≤10% layar)
- [ ] Grid halaman sesuai tabel §4 dan terasa sengaja
- [ ] Harga/kode/tanggal pakai IBM Plex Mono
- [ ] Tidak ada gradient ungu generik di luar `--primary-glow`
- [ ] State loading / kosong / error ada dan tidak pakai data mock
- [ ] Rapi di lebar 360px, 768px, 1280px
- [ ] Teks lewat next-intl (id/en); `npm run i18n:check` lolos (key id/en sama, tidak ada teks hardcode)
