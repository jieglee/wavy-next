// Efek suara hasil scan tiket (web): dibuat langsung dengan Web Audio, tanpa file audio.
// - valid: dua nada naik singkat ("ting-ting")
// - ditolak / sudah dipakai: dengung rendah dua kali
// Browser hanya mengizinkan suara setelah ada interaksi pengguna, jadi unlockScanSound() dipanggil saat petugas
// menekan tombol (nyalakan kamera / cek kode).

type Ctx = AudioContext;
let ctx: Ctx | null = null;

function audio(): Ctx | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  return ctx;
}

/** Panggil di dalam handler klik supaya suara berikutnya boleh diputar. */
export function unlockScanSound() {
  const a = audio();
  if (a && a.state === "suspended") a.resume().catch(() => {});
}

function tone(a: Ctx, freq: number, start: number, duration: number, type: OscillatorType, volume: number) {
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(a.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playScanSound(kind: "valid" | "rejected") {
  const a = audio();
  if (!a) return;
  if (a.state === "suspended") a.resume().catch(() => {});
  const now = a.currentTime + 0.01;
  if (kind === "valid") {
    tone(a, 988, now, 0.12, "sine", 0.35);
    tone(a, 1480, now + 0.11, 0.2, "sine", 0.35);
  } else {
    tone(a, 220, now, 0.18, "square", 0.12);
    tone(a, 180, now + 0.22, 0.26, "square", 0.12);
  }
}
