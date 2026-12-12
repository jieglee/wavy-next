"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { outerRadii, type VenueLayout } from "@/lib/venue/layout";
import type { VenuePalette } from "@/lib/venue/colors";
import { seatHash } from "@/lib/venue/crowd";
import { OutdoorLife } from "./outdoor-life";

// Area luar stadion (DESIGN.md §2.7) ditata seperti taman kota: plaza batu di kaki stadion dibingkai pagar tanaman,
// halaman rumput, jalan lingkar, empat jalan setapak diagonal berderet pohon & lampu, kolam di satu sisi, rumpun
// pohon di antara jalan setapak, dan sabuk hutan di tepi yang menyamarkan batas tanah ke kabut. Warnanya hijau
// redup (malam hari) supaya tidak bersaing dengan warna kategori section. Semua tanpa raycast (tidak mengganggu
// klik section) dan posisinya deterministik (seatHash), jadi tampilannya sama di tiap render & tiap pengunjung.

const col = (c: string) => new THREE.Color(c);
const noRaycast = () => null;
const TAU = Math.PI * 2;

/** Cincin elips datar (bidang XZ) antara elips dalam & luar, berpusat di (cx, cz). */
function ellipseRing(rx0: number, rz0: number, rx1: number, rz1: number, segments = 128, cx = 0, cz = 0) {
  const shape = new THREE.Shape();
  shape.absellipse(cx, -cz, rx1, rz1, 0, TAU, false, 0);
  const hole = new THREE.Path();
  hole.absellipse(cx, -cz, rx0, rz0, 0, TAU, true, 0);
  shape.holes.push(hole);
  const g = new THREE.ShapeGeometry(shape, segments);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Elips penuh datar berpusat di (cx, cz). */
function ellipseDisc(rx: number, rz: number, cx: number, cz: number, segments = 64) {
  const shape = new THREE.Shape();
  shape.absellipse(cx, -cz, rx, rz, 0, TAU, false, 0);
  const g = new THREE.ShapeGeometry(shape, segments);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Titik di elips (rx, rz) pada parameter sudut a. */
const onEllipse = (rx: number, rz: number, a: number) => ({ x: Math.cos(a) * rx, z: Math.sin(a) * rz });

/** Rotasi Y supaya sumbu X lokal sejajar garis singgung elips (rx, rz) di parameter a. */
const tangentRotY = (rx: number, rz: number, a: number) => -Math.atan2(rz * Math.cos(a), -rx * Math.sin(a));

// empat jalan setapak diagonal; panggung & sisi depan tetap lapang
const PATH_ANGLES = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
const PATH_W = 6;

// jarak tiap bagian dari kaki stadion (meter)
const PLAZA = { r0: 0.5, r1: 10 };
const HEDGE = { r0: 10, r1: 11.4 };
const ROAD = { r0: 22, r1: 30 };

type Tree = { x: number; z: number; s: number; h: number; kind: 0 | 1 };

export function Outdoor({
  layout,
  palette,
  rich,
  animate,
}: {
  layout: VenueLayout;
  palette: VenuePalette;
  rich: boolean;
  animate: boolean;
}) {
  const outer = outerRadii(layout);
  const { rx, rz } = outer;
  const R = Math.max(rx, rz);
  // jarak mutlak dari pusat: awal & akhir sabuk hutan, dan tepi tanah (jauh di dalam kabut)
  const beltIn = R * 2.45;
  const beltOut = R * 3.05;
  const groundR = R * 7;

  // "extra" = jarak sebuah titik di luar elips kaki stadion (perkiraan sepanjang arah radial)
  const extraAt = useMemo(
    () => (x: number, z: number) => {
      const a = Math.atan2(z, x);
      const er = Math.hypot(Math.cos(a) * rx, Math.sin(a) * rz);
      return Math.hypot(x, z) - er;
    },
    [rx, rz],
  );

  // kolam di sisi samping yang jauh dari kamera awal (tegak lurus arah panggung), di antara dua jalan setapak
  const pond = useMemo(() => {
    const c = onEllipse(rx + ROAD.r1 + 36, rz + ROAD.r1 + 36, -Math.PI / 2);
    return { x: c.x, z: c.z, rx: 30, rz: 16 };
  }, [rx, rz]);

  const geo = useMemo(() => {
    const ring = (a: number, b: number) => ellipseRing(rx + a, rz + a, rx + b, rz + b);
    // tanah: gradasi hijau (terang di dekat stadion → gelap di tepi) lewat warna verteks
    const ground = new THREE.RingGeometry(0.01, groundR, 128, 40).rotateX(-Math.PI / 2);
    const near = col(palette["venue-grass"]);
    const far = col(palette["venue-grass-dark"]);
    const pos = ground.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const d = Math.hypot(pos.getX(i), pos.getZ(i));
      const t = THREE.MathUtils.smoothstep(d, R * 1.5, beltIn);
      c.copy(near).lerp(far, t);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    ground.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    return {
      ground,
      plaza: ring(PLAZA.r0, PLAZA.r1),
      lawn: ring(HEDGE.r1, ROAD.r0),
      road: ring(ROAD.r0, ROAD.r1),
      water: ellipseDisc(pond.rx, pond.rz, pond.x, pond.z),
      rim: ellipseRing(pond.rx, pond.rz, pond.rx + 2.2, pond.rz + 2.2, 64, pond.x, pond.z),
    };
  }, [rx, rz, R, beltIn, groundR, pond, palette]);
  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
    },
    [geo],
  );

  // jalan setapak: dari tepi plaza lurus keluar sampai sabuk hutan
  const paths = useMemo(
    () =>
      PATH_ANGLES.map((a) => {
        const from = onEllipse(rx + PLAZA.r1 - 1, rz + PLAZA.r1 - 1, a);
        const dir = { x: Math.cos(a), z: Math.sin(a) };
        const start = Math.hypot(from.x, from.z);
        const len = beltIn + 6 - start;
        return { a, dir, from, len, x: from.x + dir.x * (len / 2), z: from.z + dir.z * (len / 2), rotY: -a };
      }),
    [rx, rz, beltIn],
  );

  /** Jarak tegak lurus titik ke jalan setapak terdekat (hanya di sisi luar). */
  const pathDist = useMemo(
    () => (x: number, z: number) =>
      Math.min(
        ...paths.map((p) => {
          const along = x * p.dir.x + z * p.dir.z;
          return along <= 0 ? Infinity : Math.abs(x * p.dir.z - z * p.dir.x);
        }),
      ),
    [paths],
  );
  const inPond = useMemo(
    () => (x: number, z: number, m: number) => ((x - pond.x) / (pond.rx + m)) ** 2 + ((z - pond.z) / (pond.rz + m)) ** 2 < 1,
    [pond],
  );

  // pohon: deretan rapi di kedua sisi jalan setapak, rumpun di antara jalan setapak, sabuk hutan di tepi
  const trees = useMemo(() => {
    const out: Tree[] = [];
    const scale = rich ? 1 : 0.45;

    // deretan pohon jalan setapak (jarak tetap, mulai setelah jalan lingkar)
    paths.forEach((p, pi) => {
      const nx = -p.dir.z;
      const nz = p.dir.x;
      for (let t = 0; t < p.len; t += rich ? 9 : 14) {
        const cx = p.from.x + p.dir.x * t;
        const cz = p.from.z + p.dir.z * t;
        if (extraAt(cx, cz) < ROAD.r1 + 5) continue;
        for (const side of [-1, 1]) {
          const x = cx + nx * side * 7.5;
          const z = cz + nz * side * 7.5;
          out.push({ x, z, s: 1.5, h: seatHash("row", pi, t) * 0.3, kind: 0 });
        }
      }
    });

    // rumpun: beberapa pusat per celah antar jalan setapak, pohon menyebar di sekitarnya
    for (let q = 0; q < 4; q++) {
      const mid = PATH_ANGLES[q] + Math.PI / 4;
      for (let g = 0; g < 4; g++) {
        const ga = mid + (seatHash("grove", q, g) - 0.5) * 1.0;
        const ge = ROAD.r1 + 22 + seatHash("grove", q, g + 9) * (beltIn - R - ROAD.r1 - 40);
        const gc = onEllipse(rx + ge, rz + ge, ga);
        const n = Math.round((18 + seatHash("grove", q, g + 20) * 14) * scale);
        for (let k = 0; k < n * 2 && k < 90; k++) {
          const a = seatHash("gt", q * 10 + g, k) * TAU;
          const r = Math.sqrt(seatHash("gt", q * 10 + g, k + 99)) * 24;
          const x = gc.x + Math.cos(a) * r;
          const z = gc.z + Math.sin(a) * r;
          if (extraAt(x, z) < ROAD.r1 + 8 || pathDist(x, z) < 13 || inPond(x, z, 8) || Math.hypot(x, z) > beltIn) continue;
          out.push({ x, z, s: 1.3 + seatHash("gt", k, g) * 0.7, h: seatHash("gt", k, q), kind: seatHash("gk", k, g) < 0.3 ? 1 : 0 });
        }
      }
    }

    // sabuk hutan: rapat, campuran pohon cemara, menutup batas pandang
    const beltN = Math.round(560 * scale);
    for (let i = 0; i < beltN; i++) {
      const a = (i / beltN) * TAU + (seatHash("belt", i, 0) - 0.5) * (TAU / beltN) * 1.5;
      const d = beltIn + seatHash("belt", i, 1) * (beltOut - beltIn);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (pathDist(x, z) < 5 && d < beltIn + 12) continue; // ujung jalan setapak masuk sedikit ke hutan
      out.push({ x, z, s: 1.6 + seatHash("belt", i, 2) * 1.0, h: seatHash("belt", i, 3), kind: seatHash("belt", i, 4) < 0.55 ? 1 : 0 });
    }
    return out;
  }, [paths, extraAt, pathDist, inPond, rx, rz, R, beltIn, beltOut, rich]);

  // pagar tanaman di tepi plaza, terputus di pintu masuk jalan setapak
  const hedge = useMemo(() => {
    const n = 140;
    const mrx = rx + (HEDGE.r0 + HEDGE.r1) / 2;
    const mrz = rz + (HEDGE.r0 + HEDGE.r1) / 2;
    const seg = (TAU * Math.hypot(mrx, mrz)) / Math.SQRT2 / n;
    return Array.from({ length: n }, (_, i) => (i / n) * TAU)
      .map((a) => ({ ...onEllipse(mrx, mrz, a), rotY: tangentRotY(mrx, mrz, a), len: seg * 0.92 }))
      .filter((h) => pathDist(h.x, h.z) > PATH_W / 2 + 1.5);
  }, [rx, rz, pathDist]);

  // garis putus-putus di tengah jalan lingkar
  const dashes = useMemo(() => {
    const n = rich ? 120 : 72;
    const mrx = rx + (ROAD.r0 + ROAD.r1) / 2;
    const mrz = rz + (ROAD.r0 + ROAD.r1) / 2;
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU;
      return { ...onEllipse(mrx, mrz, a), rotY: tangentRotY(mrx, mrz, a) };
    });
  }, [rx, rz, rich]);

  // lampu taman: di sela pohon jalan setapak (selang-seling kiri-kanan) dan beberapa di tepi jalan lingkar
  const lamps = useMemo(() => {
    const out: { x: number; z: number }[] = [];
    paths.forEach((p) => {
      const nx = -p.dir.z;
      const nz = p.dir.x;
      let side = 1;
      for (let t = 4.5; t < p.len; t += rich ? 18 : 28) {
        const cx = p.from.x + p.dir.x * t;
        const cz = p.from.z + p.dir.z * t;
        if (extraAt(cx, cz) < ROAD.r1 + 5) continue;
        out.push({ x: cx + nx * side * 4, z: cz + nz * side * 4 });
        side = -side;
      }
    });
    const n = rich ? 32 : 20;
    for (let i = 0; i < n; i++) out.push(onEllipse(rx + ROAD.r1 + 2, rz + ROAD.r1 + 2, (i / n) * TAU + Math.PI / n));
    return out;
  }, [paths, extraAt, rx, rz, rich]);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const roundRef = useRef<THREE.InstancedMesh>(null);
  const pineRef = useRef<THREE.InstancedMesh>(null);
  const hedgeRef = useRef<THREE.InstancedMesh>(null);
  const dashRef = useRef<THREE.InstancedMesh>(null);
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const bulbRef = useRef<THREE.InstancedMesh>(null);

  const round = useMemo(() => trees.filter((t) => t.kind === 0), [trees]);
  const pines = useMemo(() => trees.filter((t) => t.kind === 1), [trees]);

  useEffect(() => {
    const trunk = trunkRef.current;
    const roundMesh = roundRef.current;
    const pineMesh = pineRef.current;
    if (!trunk || !roundMesh || !pineMesh) return;
    const m = new THREE.Object3D();
    const leaf = col(palette["venue-tree"]);
    const leafDark = col(palette["venue-tree-dark"]);
    const pine = col(palette["venue-conifer"]);
    trees.forEach((t, i) => {
      m.position.set(t.x, 1.1 * t.s, t.z);
      m.rotation.set(0, 0, 0);
      m.scale.set(t.s, t.s, t.s);
      m.updateMatrix();
      trunk.setMatrixAt(i, m.matrix);
    });
    round.forEach((t, i) => {
      m.position.set(t.x, 3.6 * t.s, t.z);
      m.rotation.set(0, t.h * Math.PI, 0);
      m.scale.set(t.s, t.s * 0.92, t.s);
      m.updateMatrix();
      roundMesh.setMatrixAt(i, m.matrix);
      roundMesh.setColorAt(i, leaf.clone().lerp(leafDark, t.h * 0.75));
    });
    pines.forEach((t, i) => {
      m.position.set(t.x, 4.4 * t.s, t.z);
      m.rotation.set(0, t.h * Math.PI, 0);
      m.scale.set(t.s, t.s * 1.1, t.s);
      m.updateMatrix();
      pineMesh.setMatrixAt(i, m.matrix);
      pineMesh.setColorAt(i, pine.clone().lerp(leafDark, t.h * 0.5));
    });
    for (const mesh of [trunk, roundMesh, pineMesh]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [trees, round, pines, palette]);

  useEffect(() => {
    const hedgeMesh = hedgeRef.current;
    const dashMesh = dashRef.current;
    const pole = poleRef.current;
    const bulb = bulbRef.current;
    if (!hedgeMesh || !dashMesh || !pole || !bulb) return;
    const m = new THREE.Object3D();
    hedge.forEach((h, i) => {
      m.position.set(h.x, 0.55, h.z);
      m.rotation.set(0, h.rotY, 0);
      m.scale.set(h.len, 1, 1);
      m.updateMatrix();
      hedgeMesh.setMatrixAt(i, m.matrix);
    });
    dashes.forEach((d, i) => {
      m.position.set(d.x, -0.02, d.z);
      m.rotation.set(-Math.PI / 2, 0, d.rotY);
      m.scale.set(1, 1, 1);
      m.updateMatrix();
      dashMesh.setMatrixAt(i, m.matrix);
    });
    m.rotation.set(0, 0, 0);
    lamps.forEach((l, i) => {
      m.position.set(l.x, 2.2, l.z);
      m.updateMatrix();
      pole.setMatrixAt(i, m.matrix);
      m.position.set(l.x, 4.6, l.z);
      m.updateMatrix();
      bulb.setMatrixAt(i, m.matrix);
    });
    for (const mesh of [hedgeMesh, dashMesh, pole, bulb]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [hedge, dashes, lamps]);

  const stone = col(palette["venue-plaza"]);
  const asphalt = col(palette["venue-asphalt"]);
  const lawn = col(palette["venue-grass-light"]);
  const lampColor = col(palette["venue-lamp"]);

  return (
    <group>
      <mesh geometry={geo.ground} position={[0, -0.1, 0]} raycast={noRaycast}>
        <meshStandardMaterial vertexColors roughness={1} />
      </mesh>
      <mesh geometry={geo.lawn} position={[0, -0.07, 0]} raycast={noRaycast}>
        <meshStandardMaterial color={lawn} roughness={1} />
      </mesh>
      <mesh geometry={geo.plaza} position={[0, -0.03, 0]} raycast={noRaycast}>
        <meshStandardMaterial color={stone} roughness={0.95} />
      </mesh>
      <mesh geometry={geo.road} position={[0, -0.05, 0]} raycast={noRaycast}>
        <meshStandardMaterial color={asphalt} roughness={0.9} />
      </mesh>
      <instancedMesh ref={dashRef} args={[undefined, undefined, dashes.length]} raycast={noRaycast}>
        <planeGeometry args={[2.6, 0.35]} />
        <meshBasicMaterial color={lampColor} transparent opacity={0.45} />
      </instancedMesh>

      {paths.map((p, i) => (
        <mesh key={i} position={[p.x, -0.06, p.z]} rotation={[-Math.PI / 2, 0, p.rotY]} raycast={noRaycast}>
          <planeGeometry args={[p.len, PATH_W]} />
          <meshStandardMaterial color={stone} roughness={0.95} />
        </mesh>
      ))}

      <mesh geometry={geo.rim} position={[0, -0.04, 0]} raycast={noRaycast}>
        <meshStandardMaterial color={stone} roughness={0.95} />
      </mesh>
      <mesh geometry={geo.water} position={[0, -0.05, 0]} raycast={noRaycast}>
        <meshStandardMaterial color={col(palette["venue-water"])} roughness={0.15} metalness={0.2} />
      </mesh>

      <instancedMesh ref={hedgeRef} args={[undefined, undefined, hedge.length]} raycast={noRaycast}>
        <boxGeometry args={[1, 1.1, HEDGE.r1 - HEDGE.r0]} />
        <meshStandardMaterial color={col(palette["venue-hedge"])} roughness={1} />
      </instancedMesh>

      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]} raycast={noRaycast}>
        <cylinderGeometry args={[0.22, 0.32, 2.2, 5]} />
        <meshStandardMaterial color={col(palette["venue-trunk"])} roughness={1} />
      </instancedMesh>
      <instancedMesh ref={roundRef} args={[undefined, undefined, round.length]} raycast={noRaycast}>
        <icosahedronGeometry args={[2.2, 1]} />
        <meshStandardMaterial roughness={0.95} flatShading />
      </instancedMesh>
      <instancedMesh ref={pineRef} args={[undefined, undefined, pines.length]} raycast={noRaycast}>
        <coneGeometry args={[1.9, 5.6, 7]} />
        <meshStandardMaterial roughness={0.95} flatShading />
      </instancedMesh>

      <instancedMesh ref={poleRef} args={[undefined, undefined, lamps.length]} raycast={noRaycast}>
        <cylinderGeometry args={[0.1, 0.14, 4.4, 5]} />
        <meshStandardMaterial color={asphalt} roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={bulbRef} args={[undefined, undefined, lamps.length]} raycast={noRaycast}>
        <sphereGeometry args={[0.38, 8, 6]} />
        <meshBasicMaterial color={lampColor} toneMapped={false} />
      </instancedMesh>

      <OutdoorLife
        rx={rx}
        rz={rz}
        plazaMid={(PLAZA.r0 + PLAZA.r1) / 2}
        roadLanes={[ROAD.r0 + 2.2, ROAD.r1 - 2.2]}
        paths={paths}
        pond={pond}
        lamps={lamps}
        palette={palette}
        rich={rich}
        animate={animate}
      />
    </group>
  );
}
