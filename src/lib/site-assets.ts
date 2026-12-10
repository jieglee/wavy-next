/**
 * Aset statis situs (banner, ilustrasi, logo pembayaran, video) disimpan di Cloudinary folder `wavy/site/`,
 * bukan di `public/`. `id` = path tanpa ekstensi di bawah `wavy/site/`, mis. "banner/lulu" atau "footer/bca".
 * `f_auto,q_auto` = format & kualitas otomatis (WebP/AVIF bila browser mendukung).
 */
const BASE = "https://res.cloudinary.com/pbzbhdg3";

export const siteImage = (id: string) => `${BASE}/image/upload/f_auto,q_auto/wavy/site/${id}`;

export const siteVideo = (id: string) => `${BASE}/video/upload/q_auto/wavy/site/${id}.mp4`;
