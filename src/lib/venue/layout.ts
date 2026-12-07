// Layout venue (data dari backend: venue_templates.layout, divalidasi wavy-backend/src/modules/venue/venue.layout.ts).
// Ubah keduanya bersamaan. Satuan meter, sudut derajat. Tampak atas: x ke kanan, z ke bawah; 0° = +x, 90° = +z.
// Modul ini murni (tanpa three.js) supaya bisa dipakai peta 2D, minimap, dan stadion 3D.

export type VenueTier = {
  key: string;
  label: string;
  prefix: string;
  sections: number;
  rows: number;
  gap: number;
  depth: number;
  base: number;
  rise: number;
  skip_arc: number;
};

export type VenueFloorBlock = {
  key: string;
  label: string;
  x: number;
  z: number;
  w: number;
  d: number;
};

export type VenueLayout = {
  version: 1;
  kind: "stadium" | "arena";
  rx: number;
  rz: number;
  stage: {
    angle: number;
    width: number;
    depth: number;
    screen: { width: number; height: number };
  };
  tiers: VenueTier[];
  floor: VenueFloorBlock[];
};

export type VenueTemplate = { key: string; name: string; layout: VenueLayout };

type Vec2 = { x: number; z: number };

/** Section tribun (potongan cincin oval) atau blok floor, dengan geometri yang sudah dihitung. */
export type VenueSection =
  | {
      kind: "tier";
      key: string;
      tierIndex: number;
      tierLabel: string;
      /** sudut awal & akhir (radian) */
      a0: number;
      a1: number;
      /** offset radial dari tepi elips (meter) */
      inner: number;
      outer: number;
      base: number;
      rise: number;
      rows: number;
      /** titik tengah permukaan section (3D) */
      center: { x: number; y: number; z: number };
    }
  | {
      kind: "floor";
      key: string;
      label: string;
      x: number;
      z: number;
      w: number;
      d: number;
      center: { x: number; y: number; z: number };
    };

export const deg = (d: number) => (d * Math.PI) / 180;

/** Titik di elips (rx+off, rz+off) pada sudut a (radian). */
export const ellipsePoint = (
  layout: Pick<VenueLayout, "rx" | "rz">,
  a: number,
  off = 0,
): Vec2 => ({
  x: (layout.rx + off) * Math.cos(a),
  z: (layout.rz + off) * Math.sin(a),
});

/** Offset radial (dalam & luar) tiap tingkat. */
export function tierBands(
  layout: VenueLayout,
): { inner: number; outer: number }[] {
  let edge = 0;
  return layout.tiers.map((t) => {
    const inner = edge + t.gap;
    const outer = inner + t.depth;
    edge = outer;
    return { inner, outer };
  });
}

/** Tinggi permukaan tribun pada offset radial `s` (meter dari tepi dalam tingkat). */
export const tierHeight = (t: Pick<VenueTier, "base" | "rise">, s: number) =>
  t.base + s * t.rise;

export function buildSections(layout: VenueLayout): VenueSection[] {
  const bands = tierBands(layout);
  const stage = deg(layout.stage.angle);
  const tiers = layout.tiers.flatMap((t, ti): VenueSection[] => {
    const skip = deg(t.skip_arc);
    const start = stage + skip / 2;
    const span = 2 * Math.PI - skip;
    const step = span / t.sections;
    const { inner, outer } = bands[ti];
    return Array.from({ length: t.sections }, (_, i) => {
      const a0 = start + i * step;
      const a1 = a0 + step;
      const mid = (a0 + a1) / 2;
      const s = (outer - inner) / 2;
      const p = ellipsePoint(layout, mid, inner + s);
      return {
        kind: "tier" as const,
        key: `${t.prefix}${i + 1}`,
        tierIndex: ti,
        tierLabel: t.label,
        a0,
        a1,
        inner,
        outer,
        base: t.base,
        rise: t.rise,
        rows: t.rows,
        center: { x: p.x, y: tierHeight(t, s), z: p.z },
      };
    });
  });
  const floor = layout.floor.map((b): VenueSection => ({
    kind: "floor",
    key: b.key,
    label: b.label,
    x: b.x,
    z: b.z,
    w: b.w,
    d: b.d,
    center: { x: b.x, y: 0.4, z: b.z },
  }));
  return [...tiers, ...floor];
}

/** Posisi panggung (tengah deck) dan arah hadapnya (ke tengah lapangan). */
export function stagePlacement(layout: VenueLayout) {
  const a = deg(layout.stage.angle);
  const edge = ellipsePoint(layout, a, 0);
  const inward = layout.stage.depth / 2 + 2;
  const dirX = -Math.cos(a);
  const dirZ = -Math.sin(a);
  return {
    x: edge.x + dirX * inward,
    z: edge.z + dirZ * inward,
    /** rotasi Y supaya sumbu +x lokal menghadap ke tengah */
    rotationY: Math.PI - a,
    dir: { x: dirX, z: dirZ },
  };
}

/** Tinggi atap/ring lampu: di atas baris teratas tingkat terluar. */
export function roofHeight(layout: VenueLayout) {
  const bands = tierBands(layout);
  const last = layout.tiers.length - 1;
  return (
    tierHeight(layout.tiers[last], bands[last].outer - bands[last].inner) + 6
  );
}

/** Radius luar total (tepi tingkat terluar) per sumbu. */
export function outerRadii(layout: VenueLayout) {
  const bands = tierBands(layout);
  const off = bands[bands.length - 1].outer;
  return { rx: layout.rx + off, rz: layout.rz + off, off };
}

/** Titik tengah layar LED panggung (arah pandang dari kursi). */
export function screenTarget(layout: VenueLayout) {
  const st = stagePlacement(layout);
  return {
    x: st.x - st.dir.x * (layout.stage.depth / 2),
    y: layout.stage.screen.height / 2 + 4,
    z: st.z - st.dir.z * (layout.stage.depth / 2),
  };
}

export type Point3 = { x: number; y: number; z: number };
export type SeatPose = { eye: Point3; target: Point3 };

/** Pandangan dari satu kursi bernomor: mata ~1,2 m di atas dudukan, menghadap layar panggung. */
export const seatEyePose = (layout: VenueLayout, spot: Point3): SeatPose => ({
  eye: { x: spot.x, y: spot.y + 1.2, z: spot.z },
  target: screenTarget(layout),
});

export function seatViewpoint(layout: VenueLayout, section: VenueSection): SeatPose {
  const target = screenTarget(layout);
  if (section.kind === "floor") {
    return { eye: { x: section.x, y: 1.7, z: section.z }, target };
  }
  const mid = (section.a0 + section.a1) / 2;
  const s = (section.outer - section.inner) * 0.6;
  const p = ellipsePoint(layout, mid, section.inner + s);
  return {
    eye: { x: p.x, y: section.base + s * section.rise + 1.3, z: p.z },
    target,
  };
}

/** Semua key section (sama dengan sectionKeys di backend). */
export const sectionKeys = (layout: VenueLayout) =>
  buildSections(layout).map((s) => s.key);

/** Titik tengah tepi depan panggung (lantai deck), dipakai untuk perkiraan jarak kursi ke panggung. */
export function stageFront(layout: VenueLayout): Point3 {
  const st = stagePlacement(layout);
  return { x: st.x + st.dir.x * (layout.stage.depth / 2), y: 1.6, z: st.z + st.dir.z * (layout.stage.depth / 2) };
}

/** Perkiraan jarak (meter, dibulatkan) dari kursi ke tepi depan panggung. */
export function stageDistance(layout: VenueLayout, spot: Point3) {
  const f = stageFront(layout);
  return Math.round(Math.hypot(spot.x - f.x, spot.y - f.y, spot.z - f.z));
}
