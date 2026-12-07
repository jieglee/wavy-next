// Skenario demo UKK v3 (docs/PRD.md §7) end-to-end, headless. Empat role:
//   EO (daftar 2 tahap -> disetujui admin -> kelola event di Backstage),
//   admin (verifikasi / suspend EO, platform), pelanggan (OTP -> checkout -> tiket QR),
//   staff (app mobile; di sini lewat API yang sama dengan app: login, manifest, sinkron offline).
//
// Prasyarat (lihat e2e/README.md):
//   - backend wavy-backend (skema v3, branch chore/seed-demo-v3 atau lebih baru) jalan ke Postgres LOKAL *_test,
//     dengan SMTP_HOST=127.0.0.1 SMTP_PORT=$E2E_SMTP_PORT (sink SMTP dijalankan skrip ini) dan TICKET_SIGNING_KEY
//   - frontend wavy-next jalan dengan NEXT_PUBLIC_API_URL menunjuk ke backend itu
//
// Env: E2E_WEB, E2E_API, E2E_DB_URL (wajib localhost & nama db *_test), E2E_SMTP_PORT, E2E_IMG_PORT,
//      CHROMIUM_PATH (opsional; default chromium dari ms-playwright), E2E_HEADED=1 untuk lihat browser.
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createPublicKey, verify as edVerify, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { chromium } from "playwright-core";
import { startSmtpSink } from "./smtp-sink.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const WEB = process.env.E2E_WEB ?? "http://localhost:3001";
const API = process.env.E2E_API ?? "http://localhost:3002/api/v1";
const DB_URL = process.env.E2E_DB_URL ?? "postgres://postgres:postgres@localhost:5432/wavy_test";
const SMTP_PORT = Number(process.env.E2E_SMTP_PORT ?? 2525);
const OUT = path.join(here, "artifacts");
fs.mkdirSync(OUT, { recursive: true });

// pengaman: hanya database lokal *_test
{
  const u = new URL(DB_URL);
  if (!["localhost", "127.0.0.1"].includes(u.hostname) || !u.pathname.endsWith("_test")) {
    console.error(`E2E_DB_URL harus Postgres lokal dengan nama *_test (dapat: ${u.hostname}${u.pathname})`);
    process.exit(2);
  }
}

const msg = JSON.parse(fs.readFileSync(path.join(here, "../src/messages/id.json"), "utf8"));
const msgEn = JSON.parse(fs.readFileSync(path.join(here, "../src/messages/en.json"), "utf8"));
const sql = postgres(DB_URL, { onnotice: () => {} });
const RUN = Date.now().toString(36);
const ADMIN = { email: `admin-${RUN}@wavy.test`, password: "admin-demo-123" };
const EO = { name: `Gelombang E2E ${RUN}`, email: `eo-${RUN}@wavy.test`, password: "eo-rahasia-123" };
const STAFF = { name: `Petugas E2E ${RUN}`, email: `staff-${RUN}@wavy.test`, password: "gate-rahasia-1" };
const BUYER_A = `buyer-a-${RUN}@wavy.test`;
const BUYER_B = `buyer-b-${RUN}@wavy.test`;
const H = 60 * 60 * 1000;
const wibInput = (d) => new Date(d.getTime() + 7 * H).toISOString().slice(0, 16);
const B = msg.Backstage;

const results = [];
const ctx = {};

async function step(name, fn) {
  const started = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - started });
    console.log(`  ✓ ${name}`);
  } catch (err) {
    // baris pertama + baris "waiting for ..." dari Playwright (locator mana yang gagal)
    const lines = String(err?.message ?? err).split("\n");
    const detail = [lines[0], lines.find((l) => /waiting for/.test(l))?.trim()].filter(Boolean).join(" | ");
    results.push({ name, ok: false, ms: Date.now() - started, error: detail });
    console.log(`  ✗ ${name}\n      ${detail}`);
    for (const [label, page] of Object.entries(ctx.pages ?? {})) {
      await page.screenshot({ path: path.join(OUT, `fail-${results.length}-${label}.png`), fullPage: true }).catch(() => {});
    }
  }
}

function expect(cond, message) {
  if (!cond) throw new Error(message);
}

async function api(pathname, { token, method = "GET", body } = {}) {
  const res = await fetch(`${API}${pathname}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function newPage(browser, label, viewport = { width: 1280, height: 900 }) {
  const context = await browser.newContext({ viewport, locale: "id-ID", timezoneId: "Asia/Jakarta" });
  const page = await context.newPage();
  page.on("dialog", (d) => d.accept());
  ctx.pages[label] = page;
  return page;
}

async function closePage(label) {
  await ctx.pages[label]?.context().close();
  delete ctx.pages[label];
}

// gambar uji dengan ukuran asli tertentu (SVG width/height = naturalWidth/Height), disajikan lokal
const IMG_PORT = Number(process.env.E2E_IMG_PORT ?? 2526);
const IMG = (w, h) => `http://127.0.0.1:${IMG_PORT}/img/${w}x${h}.svg`;
function startImageServer(port) {
  const server = http.createServer((req, res) => {
    const m = req.url.match(/^\/img\/(\d+)x(\d+)\.svg/);
    if (!m) return res.writeHead(404).end();
    const [, w, h] = m;
    res.writeHead(200, { "Content-Type": "image/svg+xml", "Access-Control-Allow-Origin": "*" });
    res.end(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#345"/><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 3}" fill="#e46"/></svg>`);
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}
/** src & data-fit gambar event (EventArtwork) di dalam `scope`. */
async function artwork(scope) {
  const frame = scope.locator("[data-fit]").first();
  await frame.waitFor({ timeout: 15000 });
  await frame.scrollIntoViewIfNeeded();
  await frame.locator("img").last().evaluate(
    (img) =>
      img.complete && img.naturalWidth > 0
        ? null
        : new Promise((ok) => {
            img.addEventListener("load", ok, { once: true });
            img.addEventListener("error", ok, { once: true });
            setTimeout(ok, 10000);
          })
  );
  await scope.page().waitForTimeout(500);
  return { fit: await frame.getAttribute("data-fit"), src: await frame.locator("img").last().getAttribute("src") };
}

const overflowX = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

async function latestOtp(email, purpose) {
  for (let i = 0; i < 40; i++) {
    const [row] = await sql`SELECT code FROM otp_codes WHERE email = ${email} AND purpose = ${purpose} ORDER BY created_at DESC LIMIT 1`;
    if (row?.code) return row.code;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`kode OTP ${purpose} untuk ${email} tidak ditemukan`);
}

async function seedAdmin() {
  await sql`CREATE EXTENSION IF NOT EXISTS pgcrypto`;
  const [a] = await sql`INSERT INTO admins (name, email, password)
                        VALUES ('Admin E2E', ${ADMIN.email}, crypt(${ADMIN.password}, gen_salt('bf', 10))) RETURNING id`;
  ctx.adminId = Number(a.id);
}

/** Masuk Backstage lewat UI (pintu /creator/login untuk EO, /admin/login untuk admin). */
async function backstageLogin(page, role, cred) {
  await page.goto(`${WEB}/id/${role === "admin" ? "admin" : "creator"}/login`);
  await page.locator(`#${role}-email`).fill(cred.email);
  await page.locator(`#${role}-password`).fill(cred.password);
  await page.getByRole("button", { name: msg.Creator.login.submit, exact: true }).click();
}

/** Login customer lewat OTP (kode dari DB). `name` diisi = akun baru: langkah isi nama wajib muncul. */
async function customerLogin(page, email, name) {
  await page.goto(`${WEB}/id/auth/login`);
  await page.locator('input[type="email"]').fill(email);
  await page.getByRole("button", { name: msg.Auth.continue, exact: true }).click();
  const boxes = page.locator('input[inputmode="numeric"][maxlength="1"]');
  await boxes.first().waitFor({ timeout: 15000 });
  const code = await latestOtp(email, "customer_login");
  for (let i = 0; i < 6; i++) await boxes.nth(i).fill(code[i]);
  await page.getByRole("button", { name: msg.Auth.signIn, exact: true }).click();
  if (name) {
    const input = page.locator("#customer-name");
    await input.waitFor({ timeout: 15000 });
    await input.fill(name);
    await page.getByRole("button", { name: msg.Auth.nameSubmit, exact: true }).click();
  }
  // login OTP langsung ke Tiket saya (/home lama hanya redirect ke /tickets)
  await page.waitForURL(/\/tickets$/, { timeout: 20000 });
  await page.getByRole("heading", { name: msg.Tickets.title, exact: true }).waitFor({ timeout: 15000 });
}

/** Body POST /orders lewat API: data pemesan & pemegang per tiket wajib valid (createOrderSchema backend). */
function orderBody(categoryId, quantity) {
  return {
    event_id: ctx.eventId,
    ticket_category_id: categoryId,
    quantity,
    full_name: "Pembeli API",
    email: "pembeli.api@wavy.test",
    phone: "081234567890",
    id_number: "3171000000000009",
    birth_date: "2000-08-17",
    gender: "P",
    wa_consent: "Tidak",
    holders: Array.from({ length: quantity }, (_, i) => ({ full_name: `Pemegang API ${i + 1}`, id_number: `317100000000001${i}` })),
    agree_terms: true,
    agree_data: true,
  };
}

/** Checkout lewat UI; mengembalikan id order baru, atau null bila tetap di halaman checkout. */
async function checkout(page, eventId, categoryName, qty) {
  await page.goto(`${WEB}/id/concerts/${eventId}/checkout`);
  await page.evaluate((key) => sessionStorage.removeItem(key), `wavy-checkout-${eventId}`);
  await page.reload();
  const qtySelect = page
    .locator(`xpath=//*[text()[normalize-space()='${categoryName}']]/ancestor::*[.//select][1]//select`)
    .first();
  await qtySelect.waitFor({ timeout: 20000 });
  await qtySelect.selectOption(String(qty));
  await page.getByRole("button", { name: msg.Checkout.cta.order, exact: true }).click();
  await page.locator("#co-name").fill("Pembeli Demo");
  await page.locator("#co-phone").fill("081223333444");
  await page.locator("#co-id").fill("3171000000000001");
  // tiket 1 = pemesan ("Sama dengan data pemesan" tercentang); tiket berikutnya diisi per pemegang
  for (let i = 1; i < qty; i++) {
    await page.locator(`#co-h${i}-name`).fill(`Teman Demo ${i}`);
    await page.locator(`#co-h${i}-id`).fill(`317100000000000${i + 1}`);
  }
  await page.getByLabel(msg.Checkout.form.dobDay, { exact: true }).fill("17");
  await page.getByLabel(msg.Checkout.form.dobMonth, { exact: true }).selectOption("8");
  await page.getByLabel(msg.Checkout.form.dobYear, { exact: true }).fill("2000");
  await page.locator('input[type="radio"][name="gender"]').first().check();
  // dua checkbox persetujuan terakhir (S&K + privasi, pemrosesan data)
  const boxes = page.locator('input[type="checkbox"]');
  const count = await boxes.count();
  await boxes.nth(count - 2).check();
  await boxes.nth(count - 1).check();
  await page.getByRole("button", { name: msg.Checkout.cta.next, exact: true }).click();
  await page.getByRole("button", { name: msg.Checkout.cta.createOrder, exact: true }).click();
  try {
    await page.waitForURL(/\/orders\/\d+/, { timeout: 10000 });
    return Number(page.url().match(/\/orders\/(\d+)/)[1]);
  } catch {
    return null;
  }
}

/** Verifikasi tanda tangan QR seperti app staff: hanya public key dari GET /tickets/public-key. */
function verifyQrOffline(token, keys) {
  const [head, payload, sig] = token.split(".");
  if (head !== "WV1" || !payload || !sig) return null;
  const p = JSON.parse(Buffer.from(payload, "base64url").toString());
  const key = keys.find((k) => k.kid === p.k);
  if (!key) return null;
  const pub = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: key.public_key }, format: "jwk" });
  return edVerify(null, Buffer.from(`${head}.${payload}`), pub, Buffer.from(sig, "base64url")) ? p : null;
}

async function main() {
  const smtp = await startSmtpSink(SMTP_PORT);
  const images = await startImageServer(IMG_PORT);
  const exe = process.env.CHROMIUM_PATH ?? path.join(os.homedir(), "AppData/Local/ms-playwright/chromium-1254/chrome-win64/chrome.exe");
  const browser = await chromium.launch({ executablePath: fs.existsSync(exe) ? exe : undefined, headless: !process.env.E2E_HEADED });
  ctx.pages = {};
  console.log(`Wavy demo e2e v3 — run ${RUN}\n  web ${WEB}\n  api ${API}\n`);

  await step("0. seed admin di DB uji", seedAdmin);

  // ------------------------------------------------------------------ EO: daftar 2 tahap
  const eo = await newPage(browser, "eo");
  await step("1a. EO daftar dari navbar Kerjasama dengan kami -> /creator -> form -> OTP email -> menunggu admin", async () => {
    await eo.goto(`${WEB}/id/concerts`);
    // footer juga punya link "Kerjasama dengan kami"; langkah ini menguji yang di navbar (header)
    await eo.getByRole("banner").getByRole("link", { name: msg.Navbar.kerjasama, exact: true }).click();
    await eo.waitForURL(/\/id\/creator$/, { timeout: 15000 });
    await eo.getByRole("link", { name: msg.Creator.cta.button }).first().click();
    await eo.waitForURL(/\/creator\/register/, { timeout: 15000 });
    await eo.locator("#reg-organizer_name").fill(EO.name);
    await eo.locator("#reg-email").fill(EO.email);
    await eo.locator("#reg-password").fill(EO.password);
    await eo.locator("#reg-confirm").fill("beda-sekali-123");
    await eo.locator("#reg-whatsapp").fill("+62 812 3456 7890");
    await eo.locator("#reg-event_types").fill("Konser musik indie");
    await eo.getByRole("button", { name: msg.Creator.register.submit }).click();
    await eo.getByText(msg.Creator.register.errConfirm).waitFor({ timeout: 5000 });
    await eo.locator("#reg-confirm").fill(EO.password);
    await eo.getByRole("button", { name: msg.Creator.register.submit }).click();
    await eo.locator("#reg-code").waitFor({ timeout: 15000 });
    await eo.locator("#reg-code").fill(await latestOtp(EO.email, "organizer_verify"));
    await eo.getByRole("button", { name: msg.Creator.register.verify, exact: true }).click();
    await eo.getByRole("heading", { name: msg.Creator.register.doneTitle }).waitFor({ timeout: 15000 });
    const [o] = await sql`SELECT id, status, email_verified_at FROM organizers WHERE email = ${EO.email}`;
    expect(o?.status === "pending" && o.email_verified_at, `organizer ${JSON.stringify(o)}`);
    ctx.organizerId = Number(o.id);
    expect(smtp.recipients.includes(EO.email), "email OTP verifikasi EO tidak terkirim");
  });

  await step("1b. EO belum disetujui -> login ditolak dengan penjelasan", async () => {
    await backstageLogin(eo, "organizer", EO);
    await eo.getByText(msg.Creator.login.pendingReview).waitFor({ timeout: 10000 });
    expect(/\/creator\/login/.test(eo.url()), "EO pending masuk Backstage");
  });

  // ------------------------------------------------------------------ admin: verifikasi EO
  const admin = await newPage(browser, "admin");
  await step("2a. admin login lewat /admin/login -> Backstage dengan menu platform", async () => {
    await backstageLogin(admin, "admin", ADMIN);
    await admin.waitForURL(/\/backstage\/dashboard/, { timeout: 20000 });
    await admin.getByRole("link", { name: B.shell.nav.organizers }).first().waitFor({ timeout: 10000 });
    expect((await admin.evaluate(() => localStorage.getItem("wavy_auth_token"))) === null, "login admin mengisi sesi pelanggan");
    const login = await api("/backstage/login", { method: "POST", body: { role: "admin", ...ADMIN } });
    ctx.adminToken = login.json.access_token;
    expect(ctx.adminToken, `POST /backstage/login admin -> ${login.status}`);
  });

  await step("2b. admin menyetujui EO di Verifikasi EO (email keputusan terkirim)", async () => {
    smtp.recipients.length = 0;
    await admin.goto(`${WEB}/id/backstage/organizers`);
    await admin.getByRole("button", { name: new RegExp(EO.name) }).first().click();
    await admin.getByRole("button", { name: B.organizers.approve, exact: true }).click();
    await admin.getByText(B.organizers.done.approve).first().waitFor({ timeout: 10000 });
    const [o] = await sql`SELECT status, reviewed_by FROM organizers WHERE id = ${ctx.organizerId}`;
    expect(o.status === "active" && Number(o.reviewed_by) === ctx.adminId, `organizer ${JSON.stringify(o)}`);
    expect(smtp.recipients.includes(EO.email), "email persetujuan tidak terkirim");
  });

  await step("2c. tolak pendaftaran wajib alasan (EO lain lewat API)", async () => {
    const other = `eo-tolak-${RUN}@wavy.test`;
    await api("/auth/organizer/register", {
      method: "POST",
      body: { organizer_name: "EO Ditolak", email: other, password: "rahasia-123", whatsapp: "08123456789", event_types: "Festival" },
    });
    const code = await latestOtp(other, "organizer_verify");
    await api("/auth/organizer/verify-email", { method: "POST", body: { email: other, code } });
    const [o] = await sql`SELECT id FROM organizers WHERE email = ${other}`;
    const noReason = await api(`/admin/organizers/${o.id}/reject`, { token: ctx.adminToken, method: "POST", body: { reason: "" } });
    expect(noReason.status === 400, `tolak tanpa alasan -> ${noReason.status}`);
    const rej = await api(`/admin/organizers/${o.id}/reject`, { token: ctx.adminToken, method: "POST", body: { reason: "Data belum lengkap" } });
    expect(rej.json.status === "rejected", `tolak -> ${JSON.stringify(rej.json)}`);
    const login = await api("/backstage/login", { method: "POST", body: { role: "organizer", email: other, password: "rahasia-123" } });
    expect(login.json.error?.code === "ORGANIZER_REJECTED" && login.json.error.reason === "Data belum lengkap", `login ditolak ${JSON.stringify(login.json)}`);
  });

  // ------------------------------------------------------------------ EO: kelola event
  await step("3a. EO masuk Backstage; menu admin tidak tampil & /backstage/organizers dialihkan", async () => {
    await backstageLogin(eo, "organizer", EO);
    await eo.waitForURL(/\/backstage\/dashboard/, { timeout: 20000 });
    expect((await eo.getByRole("link", { name: B.shell.nav.organizers }).count()) === 0, "menu Verifikasi EO tampil untuk EO");
    await eo.goto(`${WEB}/id/backstage/organizers`);
    await eo.waitForURL(/\/backstage\/dashboard/, { timeout: 15000 });
    const login = await api("/backstage/login", { method: "POST", body: { role: "organizer", email: EO.email, password: EO.password } });
    ctx.eoToken = login.json.access_token;
    expect((await api("/admin/organizers", { token: ctx.eoToken })).status === 403, "EO bisa membuka /admin/organizers");
  });

  await step("3b. EO tambah artis lalu buat event (tab Informasi umum / Jadwal & lokasi / Penjualan) -> ke Kategori tiket", async () => {
    await eo.goto(`${WEB}/id/backstage/artists`);
    await eo.getByRole("button", { name: msg.Studio.artists.add }).first().click();
    await eo.locator("#ar-name").fill(`Band E2E ${RUN}`);
    await eo.getByRole("button", { name: msg.Studio.artists.save, exact: true }).click();
    await eo.getByText(`Band E2E ${RUN}`).first().waitFor({ timeout: 10000 });
    const [artist] = await sql`SELECT id, organizer_id FROM artists WHERE name = ${`Band E2E ${RUN}`}`;
    expect(Number(artist.organizer_id) === ctx.organizerId, "artis bukan milik EO");
    ctx.artistId = Number(artist.id);

    const now = new Date();
    await eo.goto(`${WEB}/id/backstage/events/new`);
    await eo.locator("#ev-title").fill(`Konser E2E ${RUN}`);
    await eo.locator("#ev-artist").selectOption(String(ctx.artistId));
    await eo.locator("#ev-category").fill("Musik");
    // banner & poster lewat cadangan URL
    for (const [i, url] of [[0, IMG(1920, 1080)], [1, IMG(1080, 1350)]]) {
      await eo.getByRole("button", { name: B.image.modeUrl }).nth(i).click();
      await eo.getByPlaceholder("https://").nth(i).fill(url);
    }
    await eo.getByText("1920×1080 px").first().waitFor({ timeout: 10000 });
    await eo.getByRole("tab", { name: B.eventForm.tab.schedule }).click();
    await eo.locator("#ev-date").fill(wibInput(new Date(now.getTime() + 30 * 24 * H)));
    await eo.locator("#ev-venue").fill("Aula E2E, Jakarta");
    await eo.getByRole("tab", { name: B.eventForm.tab.sales }).click();
    await eo.locator("#ev-sales-start").fill(wibInput(new Date(now.getTime() - H)));
    await eo.locator("#ev-sales-end").fill(wibInput(new Date(now.getTime() + 20 * 24 * H)));
    await eo.getByRole("button", { name: B.eventForm.createDraft }).click();
    await eo.waitForURL(/\/backstage\/events\/\d+\/tickets\?created=1/, { timeout: 20000 });
    ctx.eventId = Number(eo.url().match(/events\/(\d+)\//)[1]);
    await eo.getByText(B.tickets.createdTitle).waitFor({ timeout: 10000 });
    const [row] = await sql`SELECT organizer_id, created_by, status, banner_url FROM events WHERE id = ${ctx.eventId}`;
    expect(Number(row.organizer_id) === ctx.organizerId && row.created_by === null && row.status === "draft", `event ${JSON.stringify(row)}`);
    expect(row.banner_url === IMG(1920, 1080), `banner ${row.banner_url}`);
  });

  await step("3c. publish terkunci tanpa kategori & deskripsi; tambah 2 kategori (kuota 3) + periode", async () => {
    const publish = eo.getByRole("button", { name: B.workspace.publish, exact: true });
    expect(await publish.isDisabled(), "tombol publish aktif tanpa kategori");
    const api403 = await api(`/backstage/events/${ctx.eventId}/publish`, { token: ctx.eoToken, method: "POST" });
    expect(api403.json.error?.code === "DESCRIPTION_REQUIRED", `publish API -> ${JSON.stringify(api403.json)}`);
    for (const [name, price] of [["VIP", "250000"], ["Reguler", "100000"]]) {
      await eo.getByRole("button", { name: B.tickets.add }).first().click();
      await eo.locator("#cat-name").fill(name);
      await eo.locator("#cat-price").fill(price);
      await eo.locator("#cat-quota").fill("3");
      await eo.getByRole("dialog").getByRole("button", { name: B.tickets.save, exact: true }).click();
      await eo.getByRole("cell", { name }).or(eo.getByText(name, { exact: true })).first().waitFor({ timeout: 10000 });
    }
    const ev = await api(`/backstage/events/${ctx.eventId}`, { token: ctx.eoToken });
    expect(ev.json.ticket_categories?.length === 2, `jumlah kategori ${ev.json.ticket_categories?.length}`);
    ctx.cat = Object.fromEntries(ev.json.ticket_categories.map((c) => [c.name, c.id]));
    expect(await publish.isDisabled(), "publish aktif padahal deskripsi kosong");
  });

  await step("3d. EO isi deskripsi (editor), S&K, lalu publish -> pelanggan melihat EO & kategori", async () => {
    await eo.goto(`${WEB}/id/backstage/events/${ctx.eventId}/description`);
    const editor = eo.locator(".ProseMirror");
    await editor.waitFor({ timeout: 15000 });
    await editor.click();
    await eo.keyboard.type("Konser e2e Wavy. ");
    await eo.getByRole("button", { name: B.editor.tool.bold }).click();
    await eo.keyboard.type("Pintu dibuka 18.00.");
    await eo.getByRole("button", { name: B.content.save, exact: true }).click();
    await eo.getByText(B.content.descriptionSaved).first().waitFor({ timeout: 10000 });
    const [d] = await sql`SELECT description FROM events WHERE id = ${ctx.eventId}`;
    expect(/<strong>Pintu dibuka 18\.00\.<\/strong>/.test(d.description), `deskripsi ${d.description}`);

    await eo.goto(`${WEB}/id/backstage/events/${ctx.eventId}/terms`);
    await eo.locator("#terms-g-0").fill("Tiket");
    await eo.getByLabel(B.content.itemLabel.replace("{n}", "1"), { exact: true }).fill("Satu QR satu orang.");
    await eo.getByRole("button", { name: B.content.save, exact: true }).click();
    await eo.getByText(B.content.termsSaved).first().waitFor({ timeout: 10000 });

    await eo.getByRole("button", { name: B.workspace.publish, exact: true }).click();
    await eo.getByRole("button", { name: B.workspace.close }).waitFor({ timeout: 10000 });
    const pub = await api(`/concerts/${ctx.eventId}`);
    expect(pub.json.sales_status === "open", `sales_status ${pub.json.sales_status}`);
    expect(pub.json.organizer?.name === EO.name, `organizer ${JSON.stringify(pub.json.organizer)}`);
    expect(pub.json.terms_conditions === "<h3>Tiket</h3><ol><li>Satu QR satu orang.</li></ol>", `terms ${pub.json.terms_conditions}`);
  });

  await step("3e. halaman pelanggan: poster/banner sesuai bingkai, nama EO tampil, tidak melebar di 360px", async () => {
    const guest = await newPage(browser, "guest360", { width: 360, height: 800 });
    await guest.goto(`${WEB}/id/concerts/${ctx.eventId}`);
    const a = await artwork(guest.locator("#concert-hero"));
    expect(a.src === IMG(1920, 1080) && a.fit === "cover", `hero 360px ${JSON.stringify(a)}`);
    await guest.getByText(msg.ConcertDetail.organizedBy.replace("{name}", EO.name)).first().waitFor({ timeout: 10000 });
    expect((await overflowX(guest)) <= 0, "detail konser melebar di 360px");
    await closePage("guest360");
  });

  await step("3f. kepemilikan: EO tidak bisa membuka event Wavy Official / EO lain (403 NOT_OWNER)", async () => {
    const [official] = await sql`SELECT id FROM organizers WHERE is_official`;
    const [artist] = await sql`INSERT INTO artists (organizer_id, name) VALUES (${official.id}, ${"Official " + RUN}) RETURNING id`;
    const created = await api("/backstage/events", {
      token: ctx.adminToken,
      method: "POST",
      body: { title: `Official ${RUN}`, artist_id: Number(artist.id), category: "Musik", venue: "X", date: new Date(Date.now() + 40 * 24 * H).toISOString(), poster_url: "", description: "x" },
    });
    expect(created.status === 201, `admin buat event official -> ${created.status} ${JSON.stringify(created.json)}`);
    ctx.officialEventId = created.json.id;
    const res = await api(`/backstage/events/${ctx.officialEventId}`, { token: ctx.eoToken });
    expect(res.status === 403 && res.json.error?.code === "NOT_OWNER", `EO buka event official -> ${res.status}`);
    const list = await api("/backstage/events", { token: ctx.eoToken });
    expect(list.json.every((e) => e.organizer_id === ctx.organizerId), "daftar event EO berisi event EO lain");
    await eo.goto(`${WEB}/id/backstage/events/${ctx.officialEventId}`);
    await eo.getByText(msg.Errors.codes.NOT_OWNER).first().waitFor({ timeout: 15000 });
  });

  // ------------------------------------------------------------------ pelanggan
  const buyerA = await newPage(browser, "buyerA", { width: 360, height: 800 });
  await step("4a. pelanggan A: email -> OTP -> isi nama -> checkout 2 VIP -> pending", async () => {
    await customerLogin(buyerA, BUYER_A, "Pembeli A");
    ctx.orderA = await checkout(buyerA, ctx.eventId, "VIP", 2);
    expect(ctx.orderA, "tidak diarahkan ke halaman order");
    const [o] = await sql`SELECT status FROM orders WHERE id = ${ctx.orderA}`;
    expect(o.status === "pending_payment", `status ${o.status}`);
    expect((await overflowX(buyerA)) <= 0, "detail order melebar di 360px");
  });

  await step("4a2. event tanpa denah venue: Beli Tiket langsung ke checkout, /venue dialihkan, event tidak ada -> tidak ditemukan", async () => {
    const [ev] = await sql`SELECT venue_template FROM events WHERE id = ${ctx.eventId}`;
    expect(ev.venue_template === null, `event uji ternyata punya venue ${ev.venue_template}`);
    const visited = [];
    const onNav = (f) => f === buyerA.mainFrame() && visited.push(new URL(f.url()).pathname);
    buyerA.on("framenavigated", onNav);
    await buyerA.goto(`${WEB}/id/concerts/${ctx.eventId}`);
    await buyerA.getByRole("button", { name: msg.Sales.buy, exact: true }).first().click();
    await buyerA.waitForURL(new RegExp(`/concerts/${ctx.eventId}/checkout`), { timeout: 15000 });
    buyerA.off("framenavigated", onNav);
    expect(!visited.some((p) => p.endsWith("/venue")), `sempat membuka /venue: ${visited.join(" -> ")}`);
    await buyerA.getByText(msg.Checkout.categoriesTitle, { exact: true }).waitFor({ timeout: 15000 });
    expect((await buyerA.getByRole("link", { name: msg.Checkout.venueMap }).count()) === 0, "link peta venue tampil untuk event tanpa denah");

    // /venue dibuka langsung -> tampilan daftar, bukan 404
    const direct = await buyerA.goto(`${WEB}/id/concerts/${ctx.eventId}/venue`);
    expect(direct.status() === 200, `/venue HTTP ${direct.status()}`);
    await buyerA.waitForURL(new RegExp(`/concerts/${ctx.eventId}/checkout`), { timeout: 15000 });

    // 404 hanya untuk event yang memang tidak ada
    const api = await fetch(`${API}/concerts/${ctx.eventId}/venue`);
    const body = await api.json();
    expect(api.status === 200 && body.template === null && body.categories.length > 0, `GET /venue ${api.status}`);
    expect((await fetch(`${API}/concerts/999999999/venue`)).status === 404, "event tidak ada harus 404 di API");
    await buyerA.goto(`${WEB}/id/concerts/999999999/venue`);
    await buyerA.getByText(msg.Errors.notFound).waitFor({ timeout: 15000 });
    expect(buyerA.url().endsWith("/concerts/999999999/venue"), "event tidak ada malah dialihkan");
  });

  await step("4b. EO memverifikasi pembayaran di Penjualan > Daftar transaksi (verified_by_organizer)", async () => {
    await eo.goto(`${WEB}/id/backstage/events/${ctx.eventId}/transactions`);
    await eo.getByText(`#${ctx.orderA} ·`).first().click();
    await eo.getByRole("button", { name: msg.Studio.orders.approve }).click();
    await eo.getByText(msg.Studio.orders.approved).first().waitFor({ timeout: 10000 });
    const [o] = await sql`SELECT status, verified_by, verified_by_organizer FROM orders WHERE id = ${ctx.orderA}`;
    expect(o.status === "paid" && o.verified_by === null && Number(o.verified_by_organizer) === ctx.organizerId, `order ${JSON.stringify(o)}`);
  });

  await step("4c. tiket + QR Ed25519 + kode tiket muncul di Tiket saya", async () => {
    await buyerA.goto(`${WEB}/id/tickets`);
    const show = buyerA.getByRole("link", { name: msg.Tickets.showQr });
    await show.first().waitFor({ timeout: 15000 });
    expect((await show.count()) >= 2, `jumlah link QR ${await show.count()}`);
    await show.first().click();
    await buyerA.waitForURL(/\/tickets\/\d+/, { timeout: 15000 });
    await buyerA.getByText(msg.Tickets.detail.code).first().waitFor({ timeout: 10000 });
    ctx.tickets = await sql`SELECT id, code, qr_code FROM tickets WHERE order_id = ${ctx.orderA} ORDER BY id`;
    const keys = (await api("/tickets/public-key")).json.keys;
    const p = verifyQrOffline(ctx.tickets[0].qr_code, keys);
    expect(p && p.t === ctx.tickets[0].code && p.e === ctx.eventId, `QR tidak lolos verifikasi offline ${JSON.stringify(p)}`);
    await buyerA.getByText(ctx.tickets[0].code).or(buyerA.getByText(ctx.tickets[1].code)).first().waitFor({ timeout: 5000 });
    await buyerA.screenshot({ path: path.join(OUT, "tiket-qr.png") });
  });

  const buyerB = await newPage(browser, "buyerB", { width: 390, height: 844 });
  await step("5a. pelanggan B beli melebihi sisa kuota -> ditolak dengan pesan jelas", async () => {
    await customerLogin(buyerB, BUYER_B, "Pembeli B");
    const orderId = await checkout(buyerB, ctx.eventId, "VIP", 2); // VIP sisa 1
    expect(orderId === null, `order ${orderId} malah dibuat`);
    await buyerB.getByText(msg.Errors.codes.QUOTA_EXCEEDED).first().waitFor({ timeout: 10000 });
  });

  await step("5b. kategori nonaktif disembunyikan dari pelanggan & order ditolak; aktifkan lagi", async () => {
    await eo.goto(`${WEB}/id/backstage/events/${ctx.eventId}/tickets`);
    await eo.getByRole("switch", { name: B.tickets.activeLabel.replace("{name}", "Reguler") }).first().click();
    await eo.getByText(B.tickets.deactivated).first().waitFor({ timeout: 10000 });
    const pub = await api(`/concerts/${ctx.eventId}`);
    expect(pub.json.ticket_categories.map((c) => c.name).join() === "VIP", `kategori publik ${pub.json.ticket_categories.map((c) => c.name)}`);
    const token = await buyerB.evaluate(() => localStorage.getItem("wavy_auth_token"));
    const res = await api("/orders", { token, method: "POST", body: orderBody(ctx.cat.Reguler, 1) });
    expect(res.json.error?.code === "CATEGORY_INACTIVE", `order kategori nonaktif -> ${JSON.stringify(res.json)}`);
    await eo.getByRole("switch", { name: B.tickets.activeLabel.replace("{name}", "Reguler") }).first().click();
    await eo.getByText(B.tickets.activated).first().waitFor({ timeout: 10000 });
  });

  await step("5c. EO tutup penjualan -> order ditolak; buka lagi -> terbuka", async () => {
    await eo.getByRole("button", { name: B.workspace.close }).click();
    await eo.getByRole("button", { name: B.workspace.reopen }).waitFor({ timeout: 10000 });
    const token = await buyerB.evaluate(() => localStorage.getItem("wavy_auth_token"));
    const res = await api("/orders", { token, method: "POST", body: orderBody(ctx.cat.Reguler, 1) });
    expect(res.json.error?.code === "SALES_CLOSED", `POST /orders -> ${JSON.stringify(res.json)}`);
    await eo.getByRole("button", { name: B.workspace.reopen }).click();
    await eo.getByRole("button", { name: B.workspace.close }).waitFor({ timeout: 10000 });
    expect((await api(`/concerts/${ctx.eventId}`)).json.sales_status === "open", "penjualan tidak terbuka lagi");
  });

  // ------------------------------------------------------------------ staff
  await step("6a. EO membuat staff & menugaskannya ke event", async () => {
    await eo.goto(`${WEB}/id/backstage/staff`);
    await eo.getByRole("button", { name: B.staff.add }).first().click();
    await eo.locator("#st-name").fill(STAFF.name);
    await eo.locator("#st-email").fill(STAFF.email);
    await eo.locator("#st-password").fill(STAFF.password);
    await eo.getByRole("button", { name: B.staff.save, exact: true }).click();
    await eo.getByText(STAFF.email).first().waitFor({ timeout: 10000 });
    await eo.goto(`${WEB}/id/backstage/events/${ctx.eventId}/staff`);
    await eo.getByRole("button", { name: new RegExp(STAFF.name) }).click();
    await eo.getByText(B.staff.assignedToast.replace("{name}", STAFF.name)).first().waitFor({ timeout: 10000 });
    const [s] = await sql`SELECT s.id, s.organizer_id FROM staff s WHERE email = ${STAFF.email}`;
    expect(Number(s.organizer_id) === ctx.organizerId, "staff bukan milik EO");
    ctx.staffId = Number(s.id);
    // penugasan dimundurkan supaya scan "offline" beberapa menit lalu jatuh di masa tugas
    await sql`UPDATE event_staff SET assigned_at = now() - interval '1 hour' WHERE staff_id = ${ctx.staffId}`;
  });

  await step("6b. staff (app mobile): login, hanya event tugas, manifest tanpa data pribadi, token staff ditolak di Backstage", async () => {
    const login = await api("/staff/login", { method: "POST", body: { email: STAFF.email, password: STAFF.password } });
    expect(login.status === 200 && login.json.scope === "full", `staff login ${JSON.stringify(login.json)}`);
    ctx.staffToken = login.json.access_token;
    const events = await api("/staff/events", { token: ctx.staffToken });
    expect(events.json.map((e) => e.id).join() === String(ctx.eventId), `event staff ${JSON.stringify(events.json.map((e) => e.id))}`);
    const m = await api(`/staff/events/${ctx.eventId}/manifest`, { token: ctx.staffToken });
    expect(m.json.tickets.length === 2, `manifest ${m.json.tickets?.length}`);
    expect(!JSON.stringify(m.json).includes(BUYER_A) && !JSON.stringify(m.json).includes("3171000000000001"), "manifest memuat email/NIK");
    expect((await api(`/staff/events/${ctx.officialEventId}/manifest`, { token: ctx.staffToken })).status === 403, "staff membuka manifest event lain");
    expect((await api("/backstage/events", { token: ctx.staffToken })).status === 401, "token staff diterima Backstage");
  });

  await step("6c. scan offline lalu sinkron (idempoten) + scan web EO lewat Input kode: VALID lalu SUDAH DIPAKAI", async () => {
    const offline = { client_scan_id: randomUUID(), ticket_code: ctx.tickets[0].code, event_id: ctx.eventId, scanned_at: new Date(Date.now() - 5 * 60 * 1000).toISOString() };
    for (let i = 0; i < 2; i++) {
      const res = await api("/staff/sync", { token: ctx.staffToken, method: "POST", body: { device_id: "hp-e2e", scans: [offline] } });
      expect(res.json.results?.[0]?.status === "accepted", `sync ke-${i + 1} ${JSON.stringify(res.json)}`);
    }
    await eo.goto(`${WEB}/id/backstage/events/${ctx.eventId}/scan`);
    await eo.getByRole("tab", { name: msg.Studio.scan.modeCode }).click();
    await eo.locator("#scan-manual").fill(ctx.tickets[1].code.toLowerCase());
    await eo.getByRole("button", { name: msg.Studio.scan.check }).click();
    await eo.getByText(msg.Studio.scan.valid, { exact: true }).waitFor({ timeout: 10000 });
    await eo.waitForTimeout(3200);
    await eo.locator("#scan-manual").fill(ctx.tickets[0].code);
    await eo.getByRole("button", { name: msg.Studio.scan.check }).click();
    await eo.getByText(msg.Studio.scan.used, { exact: true }).waitFor({ timeout: 10000 });
    const rows = await sql`SELECT is_scanned, scanned_by_staff, scanned_by_organizer, scanned_device FROM tickets WHERE order_id = ${ctx.orderA} ORDER BY id`;
    expect(Number(rows[0].scanned_by_staff) === ctx.staffId && rows[0].scanned_device === "hp-e2e", `tiket 1 ${JSON.stringify(rows[0])}`);
    expect(Number(rows[1].scanned_by_organizer) === ctx.organizerId && rows[1].scanned_device === "web", `tiket 2 ${JSON.stringify(rows[1])}`);
  });

  await step("6d. HP kedua sinkron scan ganda -> tercatat dan tampil di Validasi > Statistik check-in", async () => {
    const dup = { client_scan_id: randomUUID(), ticket_code: ctx.tickets[1].code, event_id: ctx.eventId, scanned_at: new Date().toISOString() };
    const res = await api("/staff/sync", { token: ctx.staffToken, method: "POST", body: { device_id: "hp-e2e-2", scans: [dup] } });
    expect(res.json.results?.[0]?.reason === "already_scanned", `sync ganda ${JSON.stringify(res.json)}`);
    await eo.goto(`${WEB}/id/backstage/events/${ctx.eventId}/checkin`);
    await eo.getByText(B.checkin.reason.already_scanned).first().waitFor({ timeout: 15000 });
    await eo.getByText(ctx.tickets[1].code).first().waitFor({ timeout: 5000 });
    expect((await overflowX(eo)) <= 0, "Validasi melebar");
  });

  await step("6e. staff dinonaktifkan: scan sebelumnya tetap diterima, sesudahnya ditolak (staff_inactive)", async () => {
    const before = new Date(Date.now() - 60 * 1000).toISOString();
    await api(`/backstage/staff/${ctx.staffId}`, { token: ctx.eoToken, method: "PATCH", body: { is_active: false } });
    expect((await api("/staff/events", { token: ctx.staffToken })).json.error?.code === "STAFF_INACTIVE", "staff nonaktif masih bisa membuka event");
    const relog = await api("/staff/login", { method: "POST", body: { email: STAFF.email, password: STAFF.password } });
    expect(relog.json.scope === "sync" && relog.json.inactive, `login staff nonaktif ${JSON.stringify(relog.json)}`);
    // tiket baru untuk diuji (order pelanggan B lewat API + verifikasi EO)
    const tokenB = await buyerB.evaluate(() => localStorage.getItem("wavy_auth_token"));
    const o = await api("/orders", { token: tokenB, method: "POST", body: orderBody(ctx.cat.Reguler, 2) });
    await api(`/backstage/orders/${o.json.id}/verify`, { token: ctx.eoToken, method: "POST", body: { approve: true } });
    const t = await sql`SELECT code FROM tickets WHERE order_id = ${o.json.id} ORDER BY id`;
    const res = await api("/staff/sync", {
      token: relog.json.access_token,
      method: "POST",
      body: {
        device_id: "hp-e2e",
        scans: [
          { client_scan_id: randomUUID(), ticket_code: t[0].code, event_id: ctx.eventId, scanned_at: before },
          { client_scan_id: randomUUID(), ticket_code: t[1].code, event_id: ctx.eventId, scanned_at: new Date().toISOString() },
        ],
      },
    });
    expect(res.json.results.map((r) => r.reason ?? r.status).join() === "accepted,staff_inactive", `sinkron staff nonaktif ${JSON.stringify(res.json.results)}`);
    await api(`/backstage/staff/${ctx.staffId}`, { token: ctx.eoToken, method: "PATCH", body: { is_active: true } });
  });

  // ------------------------------------------------------------------ admin: suspend & platform
  await step("7a. admin tangguhkan EO -> sesi EO langsung berakhir, event hilang dari katalog; aktifkan lagi", async () => {
    await admin.goto(`${WEB}/id/backstage/organizers`);
    await admin.getByRole("tab", { name: new RegExp(`^${B.organizers.tab.active}`) }).click();
    await admin.getByRole("button", { name: new RegExp(EO.name) }).first().click();
    await admin.getByRole("button", { name: B.organizers.suspend, exact: true }).click();
    await admin.locator("#org-reason").fill("Uji penangguhan e2e");
    await admin.getByRole("button", { name: B.organizers.confirmSuspend, exact: true }).click();
    await admin.getByText(B.organizers.done.suspend).first().waitFor({ timeout: 10000 });
    await eo.goto(`${WEB}/id/backstage/dashboard`);
    await eo.waitForURL(/\/creator\/login\?reason=suspended/, { timeout: 20000 });
    await eo.getByText(msg.Creator.login.suspendedNow).waitFor({ timeout: 10000 });
    expect(!(await api("/concerts")).json.some((e) => e.id === ctx.eventId), "event EO suspended masih di katalog");
    const tokenB = await buyerB.evaluate(() => localStorage.getItem("wavy_auth_token"));
    const res = await api("/orders", { token: tokenB, method: "POST", body: orderBody(ctx.cat.Reguler, 1) });
    expect(res.json.error?.code === "ORGANIZER_SUSPENDED", `order saat suspend -> ${JSON.stringify(res.json)}`);
    const un = await api(`/admin/organizers/${ctx.organizerId}/unsuspend`, { token: ctx.adminToken, method: "POST" });
    expect(un.json.status === "active", "unsuspend gagal");
  });

  await step("7b. admin melihat semua event (filter EO) dan export XLSX semua order", async () => {
    const filtered = await api(`/backstage/events?organizer_id=${ctx.organizerId}`, { token: ctx.adminToken });
    expect(filtered.json.map((e) => e.id).join() === String(ctx.eventId), `filter EO ${filtered.json.map((e) => e.id)}`);
    const res = await fetch(`${API}/backstage/orders/export?format=xlsx`, { headers: { Authorization: `Bearer ${ctx.adminToken}` } });
    const buf = Buffer.from(await res.arrayBuffer());
    expect(res.status === 200 && buf.subarray(0, 2).toString() === "PK", `export xlsx -> ${res.status}`);
    // EO (aktif lagi): export event miliknya boleh, event Wavy Official 403
    const own = await fetch(`${API}/backstage/orders/export?format=csv&event_id=${ctx.eventId}`, { headers: { Authorization: `Bearer ${ctx.eoToken}` } });
    expect(own.status === 200 && (await own.text()).includes(`Konser E2E ${RUN}`), `export CSV EO -> ${own.status}`);
    const foreign = await fetch(`${API}/backstage/orders/export?format=csv&event_id=${ctx.officialEventId}`, { headers: { Authorization: `Bearer ${ctx.eoToken}` } });
    expect(foreign.status === 403, `export event official oleh EO -> ${foreign.status}`);
  });

  await step("7c. Dashboard platform & Pengguna: KPI EO/staff, tidak melebar di 360px", async () => {
    await admin.goto(`${WEB}/id/backstage/platform`);
    await admin.getByText(B.platform.organizers).first().waitFor({ timeout: 15000 });
    const stats = await api("/admin/platform/stats", { token: ctx.adminToken });
    expect(stats.json.organizers_by_status.active >= 1 && stats.json.active_staff_count >= 1, `platform ${JSON.stringify(stats.json)}`);
    await admin.screenshot({ path: path.join(OUT, "admin-platform-desktop.png"), fullPage: true });
    for (const p of ["/backstage/platform", "/backstage/users", `/backstage/events/${ctx.eventId}/sales`]) {
      await admin.setViewportSize({ width: 360, height: 800 });
      await admin.goto(`${WEB}/id${p}`);
      await admin.waitForTimeout(1500);
      expect((await overflowX(admin)) <= 0, `${p} melebar di 360px`);
    }
    await admin.screenshot({ path: path.join(OUT, "admin-sales-360.png"), fullPage: true });
    await admin.setViewportSize({ width: 1280, height: 900 });
  });

  await step("8a. /backstage wajib sesi; sesi pelanggan tidak membuka Backstage; /admin/* lama dialihkan", async () => {
    const guest = await newPage(browser, "guest");
    for (const p of ["/id/backstage", "/id/backstage/dashboard", "/id/backstage/events"]) {
      await guest.goto(`${WEB}${p}`);
      await guest.waitForURL(/\/id\/creator\/login$/, { timeout: 15000 });
    }
    await buyerA.goto(`${WEB}/id/backstage/dashboard`);
    await buyerA.waitForURL(/\/creator\/login/, { timeout: 15000 });
    await admin.goto(`${WEB}/id/admin/events`);
    await admin.waitForURL(/\/id\/backstage\/events$/, { timeout: 15000 });
    await closePage("guest");
  });

  await step("8b. ganti bahasa ke EN di shell Backstage; pilihan tersimpan (cookie NEXT_LOCALE)", async () => {
    const lang = (page, m = msg) => page.getByRole("radiogroup", { name: m.Locale.label });
    await admin.goto(`${WEB}/id/backstage/events`);
    await lang(admin).first().getByRole("radio", { name: msg.Locale.name.en }).click();
    await admin.waitForURL(/\/en\/backstage\/events/, { timeout: 15000 });
    await admin.getByRole("heading", { name: msgEn.Backstage.events.title }).waitFor({ timeout: 10000 });
    const cookie = (await admin.context().cookies()).find((c) => c.name === "NEXT_LOCALE");
    expect(cookie?.value === "en", `cookie NEXT_LOCALE = ${cookie?.value}`);
    await lang(admin, msgEn).first().getByRole("radio", { name: msgEn.Locale.name.id }).click();
    await admin.waitForURL(/\/id\/backstage\/events/, { timeout: 15000 });
  });

  await step("9. backend mati -> frontend menampilkan error, bukan data palsu", async () => {
    const c9 = buyerA.context();
    await c9.route(`${API}/**`, (route) => route.abort("connectionrefused"));
    await buyerA.goto(`${WEB}/id/tickets`);
    await buyerA.getByText(msg.Errors.network).first().waitFor({ timeout: 15000 });
    expect((await buyerA.getByRole("link", { name: msg.Tickets.showQr }).count()) === 0, "tiket tetap tampil saat backend mati");
    await buyerA.screenshot({ path: path.join(OUT, "backend-mati.png") });
    await c9.unroute(`${API}/**`);
  });

  await browser.close();
  smtp.close();
  images.close();
  await sql.end();

  const failed = results.filter((r) => !r.ok);
  fs.writeFileSync(path.join(OUT, "result.json"), JSON.stringify({ run: RUN, results }, null, 2));
  console.log(`\n${results.length - failed.length}/${results.length} langkah lolos`);
  process.exit(failed.length ? 1 : 0);
}

main().catch(async (err) => {
  console.error(err);
  await sql.end().catch(() => {});
  process.exit(1);
});
