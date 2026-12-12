import * as THREE from "three";
import {
  ellipsePoint,
  outerRadii,
  roofHeight,
  type VenueLayout,
  type VenueSection,
} from "@/lib/venue/layout";

// Geometri stadion prosedural (dari data layout, bukan file model). Dibuat sekali per layout (useMemo).

/** Jumlah potongan busur per derajat: cukup halus tanpa banyak segitiga. */
const arcSteps = (a0: number, a1: number) =>
  Math.max(3, Math.ceil(((a1 - a0) * 180) / Math.PI / 3));

/**
 * Permukaan tribun berundak untuk satu section: tiap baris = pijakan datar + tegakan, ditambah dinding depan
 * (ke lapangan) dan dinding belakang. Non-indexed supaya normal per sisi tegas (tampilan undakan).
 */
const WALL = 0.22;
const RISER = 0.72;

export function sectionGeometry(
  layout: VenueLayout,
  s: Extract<VenueSection, { kind: "tier" }>,
) {
  const pos: number[] = [];
  const steps = arcSteps(s.a0, s.a1);
  const rowDepth = (s.outer - s.inner) / s.rows;
  const h = (r: number) => s.base + r * rowDepth * s.rise;
  const p = (a: number, off: number, y: number) => {
    const e = ellipsePoint(layout, a, off);
    return [e.x, y, e.z];
  };
  // warna verteks = pengali warna section: pijakan penuh, tegakan sedikit lebih gelap (baris terbaca), dinding depan &
  // belakang gelap supaya perhatian ada di tribun berwarna, bukan di dinding luar stadion
  const shade: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], k = 1) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 6; i++) shade.push(k, k, k);
  };
  for (let i = 0; i < steps; i++) {
    const a0 = s.a0 + ((s.a1 - s.a0) * i) / steps;
    const a1 = s.a0 + ((s.a1 - s.a0) * (i + 1)) / steps;
    // dinding depan (lapangan -> baris pertama)
    quad(
      p(a0, s.inner, 0),
      p(a1, s.inner, 0),
      p(a1, s.inner, h(0)),
      p(a0, s.inner, h(0)),
      WALL,
    );
    for (let r = 0; r < s.rows; r++) {
      const o0 = s.inner + r * rowDepth;
      const o1 = o0 + rowDepth;
      // pijakan baris r
      quad(p(a0, o0, h(r)), p(a1, o0, h(r)), p(a1, o1, h(r)), p(a0, o1, h(r)));
      // tegakan ke baris berikutnya
      quad(
        p(a0, o1, h(r)),
        p(a1, o1, h(r)),
        p(a1, o1, h(r + 1)),
        p(a0, o1, h(r + 1)),
        RISER,
      );
    }
    // dinding belakang
    quad(
      p(a1, s.outer, 0),
      p(a0, s.outer, 0),
      p(a0, s.outer, h(s.rows) + 1.5),
      p(a1, s.outer, h(s.rows) + 1.5),
      WALL,
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(shade, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export type SeatInfo = {
  matrices: THREE.Matrix4[];
  ranges: Map<string, [number, number]>;
};

/**
 * Posisi kursi (visual saja, InstancedMesh): per section, per baris, berjarak `spacing` meter di sepanjang busur.
 * `ranges` = indeks instance per section supaya warna kursi bisa diubah per section (hover/status).
 * Jarak dilonggarkan otomatis bila total melebihi `max` instance (jaga FPS).
 */
export function seatLayout(
  layout: VenueLayout,
  sections: VenueSection[],
  max = 14000,
): SeatInfo {
  const tiers = sections.filter(
    (s): s is Extract<VenueSection, { kind: "tier" }> => s.kind === "tier",
  );
  const build = (spacing: number) => {
    const matrices: THREE.Matrix4[] = [];
    const ranges = new Map<string, [number, number]>();
    const dummy = new THREE.Object3D();
    for (const s of tiers) {
      const start = matrices.length;
      const rowDepth = (s.outer - s.inner) / s.rows;
      for (let r = 0; r < s.rows; r++) {
        const off = s.inner + r * rowDepth + rowDepth * 0.55;
        const y = s.base + r * rowDepth * s.rise + 0.25;
        // panjang busur kira-kira (elips ~ lingkaran rata-rata)
        const radius = (layout.rx + layout.rz) / 2 + off;
        const count = Math.max(
          1,
          Math.floor(((s.a1 - s.a0) * radius) / spacing) - 1,
        );
        for (let k = 0; k < count; k++) {
          const a = s.a0 + ((s.a1 - s.a0) * (k + 1)) / (count + 1);
          const e = ellipsePoint(layout, a, off);
          dummy.position.set(e.x, y, e.z);
          dummy.lookAt(0, y, 0); // menghadap ke lapangan
          dummy.updateMatrix();
          matrices.push(dummy.matrix.clone());
        }
      }
      ranges.set(s.key, [start, matrices.length]);
    }
    return { matrices, ranges };
  };
  let spacing = 1.1;
  let out = build(spacing);
  while (out.matrices.length > max && spacing < 4) {
    spacing *= 1.25;
    out = build(spacing);
  }
  return out;
}

/** Elips datar (lapangan / lantai floor). */
export function ellipseShapeGeometry(rx: number, rz: number, segments = 96) {
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, rx, rz, 0, Math.PI * 2, false, 0);
  const g = new THREE.ShapeGeometry(shape, segments);
  g.rotateX(-Math.PI / 2); // bidang XY -> XZ, normal menghadap ke atas
  return g;
}

/** Titik-titik lampu di pinggir atap (InstancedMesh bola kecil). */
export function roofLightPositions(layout: VenueLayout, spacing = 5) {
  const { off } = outerRadii(layout);
  const y = roofHeight(layout);
  const r = (layout.rx + layout.rz) / 2 + off;
  const count = Math.round((2 * Math.PI * r) / spacing);
  return Array.from({ length: count }, (_, i) => {
    const e = ellipsePoint(layout, (i / count) * Math.PI * 2, off + 1);
    return new THREE.Vector3(e.x, y, e.z);
  });
}

/** Kurva elips untuk tabung cincin atap. */
export function roofCurve(layout: VenueLayout) {
  const { off } = outerRadii(layout);
  const y = roofHeight(layout);
  const pts = Array.from({ length: 128 }, (_, i) => {
    const e = ellipsePoint(layout, (i / 128) * Math.PI * 2, off + 1);
    return new THREE.Vector3(e.x, y, e.z);
  });
  return new THREE.CatmullRomCurve3(pts, true);
}

/** Tekstur layar LED: gradien token + judul, digambar di canvas (tanpa aset luar). */
export function ledTexture(
  colors: { from: string; to: string; text: string },
  title: string,
) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, c.width, c.height);
  g.addColorStop(0, colors.from);
  g.addColorStop(1, colors.to);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  // garis piksel LED tipis
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = colors.text;
  for (let y = 0; y < c.height; y += 6) ctx.fillRect(0, y, c.width, 1);
  ctx.globalAlpha = 1;
  ctx.fillStyle = colors.text;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 72px Poppins, system-ui, sans-serif";
  ctx.fillText(
    title.length > 28 ? `${title.slice(0, 27)}…` : title,
    c.width / 2,
    c.height / 2,
  );
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Label section (A1, VIP-1) sebagai sprite canvas — tanpa font dari CDN. */
export function labelTexture(text: string, color: string) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 40px Poppins, system-ui, sans-serif";
  ctx.fillText(text, 64, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
