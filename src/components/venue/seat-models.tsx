"use client";

import { useEffect, useMemo, useRef } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Point3 } from "@/lib/venue/layout";
import type { VenuePalette } from "@/lib/venue/colors";
import type { SectionInfo } from "@/lib/venue/sections";
import type { SeatSpot } from "@/lib/venue/seats";
import { crowdDensity, isCrowded, seatHash } from "@/lib/venue/crowd";
import { seatId, type SeatState } from "@/lib/venue/seat-pick";
import { LIGHT_WHITE, type LightstickData } from "./concert-fx";

// Kursi & penonton (DESIGN.md §2.7). Semua kursi tiap section dihitung dari layout (sama dengan backend) dan
// digambar sebagai satu InstancedMesh; penonton = orang (badan + kepala) yang memegang lightstick (Audience), plus
// cahaya lightstick beranimasi di mode konser (concert-fx). Kursi section kategori "seat" memakai
// status nyata (terjual / ditahan / pilihanmu), section lain memakai kepadatan dari sisa kuota kategorinya.

export type SectionSpots = { key: string; kind: "tier" | "floor"; spots: SeatSpot[] };

/** Status kursi bernomor untuk peta (section kategori seat saja). `version` berubah setiap isinya berubah. */
export type SeatBoard = {
  seatSections: Set<string>;
  state: (section: string, row: number, seat: number) => SeatState;
  version: string;
};

const col = (c: string) => new THREE.Color(c);
const mix = (a: string, b: string, t: number) => col(a).lerp(col(b), t);

export const concreteColor = (p: VenuePalette) => mix(p["venue-sky"], p["venue-haze"], 0.42);
const occupiedColor = (p: VenuePalette) => mix(p["venue-sky"], p["venue-haze"], 0.16);

/** Warna kursi tersedia per status section: kategori = warna cerah; habis = abu; tidak dijual = redup. */
export function freeSeatColor(p: VenuePalette, info: SectionInfo | undefined) {
  if (!info || info.status === "unmapped" || !info.token) return concreteColor(p).lerp(col(p["venue-haze"]), 0.25);
  if (info.status === "soldout") return mix(p["venue-haze"], p["muted-foreground"], 0.6);
  if (info.status === "offsale") return concreteColor(p).lerp(col(p[info.token]), 0.35);
  return col(p[info.token]);
}

/** Warna kursi bernomor dari status. */
export function seatStateColor(p: VenuePalette, info: SectionInfo | undefined, state: SeatState, hovered = false) {
  let c: THREE.Color;
  if (state === "selected") c = LIGHT_WHITE.clone();
  else if (state === "picked") c = col(p.primary).lerp(LIGHT_WHITE, 0.3);
  else if (state === "sold") c = occupiedColor(p);
  else if (state === "held") c = mix(p.warning, p["venue-sky"], 0.45);
  else c = freeSeatColor(p, info);
  if (hovered) c.lerp(LIGHT_WHITE, 0.55);
  return c;
}

type SpotKind = "free" | "occupied" | SeatState | "standing";

function spotKind(
  section: SectionSpots,
  s: SeatSpot,
  info: SectionInfo | undefined,
  board: SeatBoard,
  concert: boolean,
): SpotKind {
  if (board.seatSections.has(section.key)) return board.state(section.key, s.row, s.seat);
  const density = concert ? crowdDensity(info) : info?.status === "soldout" ? 1 : 0;
  const crowded = isCrowded(section.key, s.row, s.seat, density);
  // floor non-kursi = area berdiri: tanpa kursi, penonton saja
  if (section.kind === "floor") return crowded ? "standing" : "free";
  return crowded ? "occupied" : "free";
}

/**
 * Warna cahaya lightstick penonton: warna kategori section dicampur putih, jadi dari jauh tiap section tetap terbaca
 * warnanya (seperti peta kursi konser), bukan satu warna pink untuk seluruh stadion.
 */
export function crowdGlow(p: VenuePalette, info: SectionInfo | undefined) {
  return freeSeatColor(p, info).lerp(LIGHT_WHITE, 0.3);
}

/** Data lightstick untuk semua penonton (kursi terjual + kepadatan section lain). */
export function buildLightsticks(
  all: SectionSpots[],
  info: Map<string, SectionInfo>,
  board: SeatBoard,
  palette: VenuePalette,
): LightstickData {
  const pos: number[] = [];
  const colors: number[] = [];
  const phases: number[] = [];
  for (const section of all) {
    const i = info.get(section.key);
    const tint = crowdGlow(palette, i);
    for (const s of section.spots) {
      const k = spotKind(section, s, i, board, true);
      if (k !== "occupied" && k !== "sold" && k !== "standing") continue;
      const h = seatHash(section.key, s.row, s.seat);
      const tip = stickTip(s, h, k === "standing");
      pos.push(tip.x, tip.y, tip.z);
      const c = h < 0.75 ? tint : LIGHT_WHITE;
      colors.push(c.r, c.g, c.b);
      phases.push(h);
    }
  }
  return { positions: new Float32Array(pos), colors: new Float32Array(colors), phases: new Float32Array(phases) };
}

/**
 * Semua kursi venue (tribun + floor kursi), satu InstancedMesh tanpa raycast (klik memakai mesh section).
 * `hide` = section yang sedang tampil detail; `hideNear` = kursi dekat mata saat mode duduk (diganti model detail).
 */
export function CrowdSeats({
  all,
  info,
  board,
  palette,
  concert,
  hovered,
  selected,
  hide,
  hideNear,
}: {
  all: SectionSpots[];
  info: Map<string, SectionInfo>;
  board: SeatBoard;
  palette: VenuePalette;
  concert: boolean;
  hovered: string | null;
  selected: string | null;
  hide: string | null;
  hideNear: { x: number; z: number; r: number } | null;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  // kursi yang digambar (floor berdiri tidak punya kursi)
  const items = useMemo(() => {
    const out: { section: SectionSpots; spot: SeatSpot }[] = [];
    for (const section of all) {
      const seated = section.kind === "tier" || board.seatSections.has(section.key);
      if (seated) for (const spot of section.spots) out.push({ section, spot });
    }
    return out;
    // board.seatSections berubah hanya saat data venue berubah
  }, [all, board.seatSections]);
  const ranges = useMemo(() => {
    const m = new Map<string, [number, number]>();
    items.forEach((it, i) => {
      const r = m.get(it.section.key);
      if (r) r[1] = i + 1;
      else m.set(it.section.key, [i, i + 1]);
    });
    return m;
  }, [items]);
  const nx = hideNear?.x;
  const nz = hideNear?.z;
  const nr = hideNear?.r;
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const [from, to] = (hide && ranges.get(hide)) || [-1, -1];
    items.forEach(({ spot: s }, i) => {
      const near = nr !== undefined && Math.hypot(s.x - nx!, s.z - nz!) < nr;
      if ((i >= from && i < to) || near) {
        mesh.setMatrixAt(i, zero);
        return;
      }
      dummy.position.set(s.x, s.y + 0.28, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, ranges, hide, nx, nz, nr]);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const occupied = occupiedColor(palette);
    const cache = new Map<string, THREE.Color>();
    items.forEach(({ section, spot }, i) => {
      const inf = info.get(section.key);
      const k = spotKind(section, spot, inf, board, concert);
      const lift = selected === section.key ? 0.35 : hovered === section.key ? 0.25 : 0;
      let c: THREE.Color;
      // kursi berpenonton tetap berwarna kategori (lebih gelap), supaya section tetap terbaca warnanya
      if (k === "occupied" || k === "standing") c = freeSeatColor(palette, inf).lerp(occupied, 0.45);
      else if (k === "free") {
        const key = section.key;
        c = cache.get(key) ?? freeSeatColor(palette, inf);
        cache.set(key, c);
        c = c.clone();
      } else c = seatStateColor(palette, inf, k);
      if (lift) c.lerp(LIGHT_WHITE, lift);
      mesh.setColorAt(i, c);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    // board.version mewakili isi board.state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, info, board.version, palette, concert, hovered, selected]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} raycast={() => null}>
      <boxGeometry args={[0.6, 0.5, 0.55]} />
      <meshStandardMaterial roughness={0.55} />
    </instancedMesh>
  );
}

/** Kursi bernomor section yang di-zoom: InstancedMesh dengan raycast per kursi (hover & klik). */
export function DetailSeats({
  sectionKey,
  seats,
  state,
  hovered,
  info,
  palette,
  onHover,
  onPick,
}: {
  sectionKey: string;
  seats: SeatSpot[];
  state: (row: number, seat: number) => SeatState;
  hovered: string | null;
  info: SectionInfo | undefined;
  palette: VenuePalette;
  onHover: (spot: SeatSpot | null, e?: PointerEvent) => void;
  onPick: (spot: SeatSpot) => void;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    seats.forEach((s, i) => {
      dummy.position.set(s.x, s.y + 0.32, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [seats]);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    seats.forEach((s, i) =>
      mesh.setColorAt(i, seatStateColor(palette, info, state(s.row, s.seat), hovered === seatId(s.row, s.seat))),
    );
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [seats, state, hovered, palette, info]);
  const spot = (e: ThreeEvent<PointerEvent | MouseEvent>) => (e.instanceId === undefined ? undefined : seats[e.instanceId]);
  return (
    <instancedMesh
      key={sectionKey}
      ref={ref}
      args={[undefined, undefined, seats.length]}
      onPointerMove={(e) => {
        e.stopPropagation();
        onHover(spot(e) ?? null, e.nativeEvent);
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 6) return;
        const s = spot(e);
        if (s) onPick(s);
      }}
    >
      <boxGeometry args={[0.66, 0.58, 0.6]} />
      <meshStandardMaterial roughness={0.5} emissiveIntensity={0.15} />
    </instancedMesh>
  );
}

const NEAR_RADIUS = 14;
const NEAR_MAX = 700;

/**
 * Mode duduk: kursi berbantalan detail (dudukan + sandaran membulat, rangka & sandaran tangan) untuk kursi di
 * sekitar mata, plus siluet penonton di kursi yang terisi. Hanya kursi dalam radius 14 m di depan/samping.
 */
export function NearChairs({
  all,
  info,
  board,
  palette,
  eye,
  target,
  concert,
}: {
  all: SectionSpots[];
  info: Map<string, SectionInfo>;
  board: SeatBoard;
  palette: VenuePalette;
  eye: Point3;
  target: Point3;
  concert: boolean;
}) {
  const cushionRef = useRef<THREE.InstancedMesh>(null);
  const backRef = useRef<THREE.InstancedMesh>(null);
  const frameRef = useRef<THREE.InstancedMesh>(null);
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const geos = useMemo(
    () => ({
      cushion: new RoundedBoxGeometry(0.54, 0.14, 0.5, 2, 0.05),
      back: new RoundedBoxGeometry(0.54, 0.62, 0.12, 2, 0.05),
      frame: new THREE.BoxGeometry(0.62, 0.4, 0.46),
    }),
    [],
  );
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);
  const near = useMemo(() => {
    const dir = new THREE.Vector2(target.x - eye.x, target.z - eye.z).normalize();
    const out: { section: SectionSpots; spot: SeatSpot; d: number }[] = [];
    for (const section of all) {
      // floor berdiri tidak punya kursi
      if (section.kind === "floor" && !board.seatSections.has(section.key)) continue;
      for (const spot of section.spots) {
        const dx = spot.x - eye.x;
        const dz = spot.z - eye.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.3 || d > NEAR_RADIUS || Math.abs(spot.y - eye.y) > 7) continue;
        if (dx * dir.x + dz * dir.y < -1.5) continue;
        out.push({ section, spot, d });
      }
    }
    return out.sort((a, b) => a.d - b.d).slice(0, NEAR_MAX);
  }, [all, board.seatSections, eye.x, eye.z, eye.y, target.x, target.z]);
  useEffect(() => {
    const dummy = new THREE.Object3D();
    const frame = mix(palette["venue-sky"], palette.stage, 0.4);
    const occupied = occupiedColor(palette).lerp(col(palette.stage), 0.5);
    let people = 0;
    near.forEach(({ section, spot: s }, i) => {
      const inf = info.get(section.key);
      const k = spotKind(section, s, inf, board, concert);
      const seated = k === "occupied" || k === "sold";
      const place = (ref: React.RefObject<THREE.InstancedMesh | null>, idx: number, x: number, y: number, z: number) => {
        // offset lokal (x kanan, z depan) diputar ke arah hadap kursi
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, s.rotY, 0);
        dummy.translateX(x);
        dummy.translateY(y);
        dummy.translateZ(z);
        dummy.updateMatrix();
        ref.current?.setMatrixAt(idx, dummy.matrix);
      };
      place(cushionRef, i, 0, 0.46, 0.02);
      place(backRef, i, 0, 0.78, -0.24);
      place(frameRef, i, 0, 0.2, 0);
      const c = k === "free" ? freeSeatColor(palette, inf) : seatStateColor(palette, inf, k === "occupied" ? "sold" : (k as SeatState));
      // bantalan sedikit lebih gelap dari warna kategori supaya terlihat seperti kain
      const cushion = c.clone().lerp(col(palette.stage), 0.25);
      cushionRef.current?.setColorAt(i, cushion);
      backRef.current?.setColorAt(i, cushion);
      frameRef.current?.setColorAt(i, frame);
      if (seated && people < NEAR_MAX) {
        place(bodyRef, people, 0, 0.98, -0.05);
        place(headRef, people, 0, 1.5, -0.02);
        bodyRef.current?.setColorAt(people, occupied);
        headRef.current?.setColorAt(people, occupied);
        people++;
      }
    });
    for (const r of [cushionRef, backRef, frameRef, bodyRef, headRef]) {
      const m = r.current;
      if (!m) continue;
      m.count = r === bodyRef || r === headRef ? people : near.length;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }
    // board.version mewakili isi board.state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, info, board.version, palette, concert]);
  return (
    <group>
      <instancedMesh ref={cushionRef} args={[geos.cushion, undefined, NEAR_MAX]} raycast={() => null}>
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={backRef} args={[geos.back, undefined, NEAR_MAX]} raycast={() => null}>
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={frameRef} args={[geos.frame, undefined, NEAR_MAX]} raycast={() => null}>
        <meshStandardMaterial roughness={0.4} metalness={0.5} />
      </instancedMesh>
      <instancedMesh ref={bodyRef} args={[undefined, undefined, NEAR_MAX]} raycast={() => null}>
        <capsuleGeometry args={[0.2, 0.42, 3, 8]} />
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[undefined, undefined, NEAR_MAX]} raycast={() => null}>
        <sphereGeometry args={[0.13, 10, 8]} />
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
    </group>
  );
}

/** Penanda "Kamu di sini" di atas kursi terpilih: pin + label (canvas), naik-turun pelan. */
export function YouAreHere({
  spot,
  label,
  palette,
  animate,
  scale,
}: {
  spot: Point3;
  label: string;
  palette: VenuePalette;
  animate: boolean;
  scale: number;
}) {
  const ref = useRef<THREE.Group>(null);
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 384;
    c.height = 96;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = palette["venue-1"];
    ctx.beginPath();
    ctx.roundRect(4, 4, 376, 88, 44);
    ctx.fill();
    ctx.fillStyle = "white";
    ctx.font = "bold 44px Poppins, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 192, 50);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [label, palette]);
  useEffect(() => () => texture.dispose(), [texture]);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = spot.y + (animate ? Math.sin(clock.elapsedTime * 2.4) * 0.25 * scale : 0);
  });
  const s = Math.max(scale, 0.5);
  return (
    <group ref={ref} position={[spot.x, spot.y, spot.z]}>
      <mesh position={[0, 1.6 * s, 0]} rotation={[Math.PI, 0, 0]} raycast={() => null}>
        <coneGeometry args={[0.45 * s, 1.2 * s, 16]} />
        <meshBasicMaterial color={col(palette["venue-1"])} toneMapped={false} />
      </mesh>
      <mesh position={[0, 2.5 * s, 0]} raycast={() => null}>
        <sphereGeometry args={[0.45 * s, 16, 12]} />
        <meshBasicMaterial color={LIGHT_WHITE} toneMapped={false} />
      </mesh>
      <sprite position={[0, 4 * s, 0]} scale={[6 * s, 1.5 * s, 1]} raycast={() => null}>
        <spriteMaterial map={texture} transparent depthTest={false} depthWrite={false} />
      </sprite>
    </group>
  );
}

/** Sisi kanan kursi (tangan pemegang lightstick). */
const rightOf = (rotY: number) => ({ x: Math.cos(rotY), z: -Math.sin(rotY) });

/** Ujung lightstick penonton: dipakai cahaya beranimasi (mode konser) dan model orang supaya posisinya sama. */
export function stickTip(s: SeatSpot, h: number, standing: boolean) {
  const r = rightOf(s.rotY);
  const side = 0.28 + h * 0.08;
  return { x: s.x + r.x * side, y: s.y + (standing ? 2.15 : 1.6) + h * 0.25, z: s.z + r.z * side };
}

/**
 * Penonton di kursi/area yang terisi (kursi terjual, kepadatan section, atau section habis): badan, kepala, dan
 * lightstick yang ujungnya menyala (warna kategori section bercampur putih, sama dengan cahaya mode konser). Tiga InstancedMesh tanpa
 * raycast. Penonton dekat mata disembunyikan saat mode duduk (pemandangan tidak tertutup).
 */
export function Audience({
  all,
  info,
  board,
  palette,
  concert,
  hideNear,
}: {
  all: SectionSpots[];
  info: Map<string, SectionInfo>;
  board: SeatBoard;
  palette: VenuePalette;
  concert: boolean;
  hideNear: { x: number; z: number; r: number } | null;
}) {
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const stickRef = useRef<THREE.InstancedMesh>(null);
  const tipRef = useRef<THREE.InstancedMesh>(null);
  const people = useMemo(() => {
    const out: { s: SeatSpot; h: number; standing: boolean; cat: THREE.Color; glow: THREE.Color }[] = [];
    for (const section of all) {
      const i = info.get(section.key);
      const cat = freeSeatColor(palette, i);
      const glow = crowdGlow(palette, i);
      for (const s of section.spots) {
        const k = spotKind(section, s, i, board, concert);
        if (k !== "occupied" && k !== "sold" && k !== "standing") continue;
        out.push({ s, h: seatHash(section.key, s.row, s.seat), standing: k === "standing", cat, glow });
      }
    }
    return out;
    // board.version mewakili isi board.state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, info, board.version, concert, palette]);
  const nx = hideNear?.x;
  const nz = hideNear?.z;
  const nr = hideNear?.r;
  useEffect(() => {
    const body = bodyRef.current;
    const head = headRef.current;
    const stick = stickRef.current;
    const tip = tipRef.current;
    if (!body || !head || !stick || !tip) return;
    const m = new THREE.Object3D();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const dark = col(palette["venue-sky"]);
    const skin = mix(palette["venue-haze"], palette.warning, 0.35).lerp(LIGHT_WHITE, 0.35);
    people.forEach(({ s, h, standing, cat, glow }, i) => {
      if (nr !== undefined && Math.hypot(s.x - nx!, s.z - nz!) < nr) {
        for (const mesh of [body, head, stick, tip]) mesh.setMatrixAt(i, zero);
        return;
      }
      const base = s.y + (standing ? 0.75 : 0.62);
      m.rotation.set(0, s.rotY, 0);
      m.scale.set(1, standing ? 1.25 : 1, 1);
      m.position.set(s.x, base, s.z);
      m.updateMatrix();
      body.setMatrixAt(i, m.matrix);
      // baju bernuansa warna kategori section (gelap-terang acak), kepala terang: dari jauh section tetap terbaca
      body.setColorAt(i, dark.clone().lerp(cat, 0.35 + h * 0.35));
      m.scale.set(1, 1, 1);
      m.position.set(s.x, base + (standing ? 0.72 : 0.58), s.z);
      m.updateMatrix();
      head.setMatrixAt(i, m.matrix);
      head.setColorAt(i, skin.clone().lerp(dark, h * 0.25));
      const t = stickTip(s, h, standing);
      const r = rightOf(s.rotY);
      // batang dari tangan (bahu kanan) ke ujung, sedikit miring ke luar
      const hand = { x: s.x + r.x * 0.24, y: base + 0.25, z: s.z + r.z * 0.24 };
      const dx = t.x - hand.x;
      const dy = t.y - hand.y;
      const dz = t.z - hand.z;
      const len = Math.hypot(dx, dy, dz);
      m.position.set((hand.x + t.x) / 2, (hand.y + t.y) / 2, (hand.z + t.z) / 2);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
      m.scale.set(1, len, 1);
      m.updateMatrix();
      stick.setMatrixAt(i, m.matrix);
      m.quaternion.identity();
      m.rotation.set(0, 0, 0);
      m.scale.set(1, 1, 1);
      m.position.set(t.x, t.y, t.z);
      m.updateMatrix();
      tip.setMatrixAt(i, m.matrix);
      tip.setColorAt(i, h < 0.75 ? glow : LIGHT_WHITE);
    });
    for (const mesh of [body, head, stick, tip]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [people, palette, nx, nz, nr]);
  const n = people.length;
  if (n === 0) return null;
  return (
    <group>
      <instancedMesh ref={bodyRef} args={[undefined, undefined, n]} raycast={() => null}>
        <capsuleGeometry args={[0.2, 0.42, 2, 6]} />
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[undefined, undefined, n]} raycast={() => null}>
        <sphereGeometry args={[0.15, 7, 5]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={stickRef} args={[undefined, undefined, n]} raycast={() => null}>
        <cylinderGeometry args={[0.025, 0.025, 1, 4]} />
        <meshStandardMaterial color={mix(palette["venue-haze"], palette.foreground, 0.4)} roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={tipRef} args={[undefined, undefined, n]} raycast={() => null}>
        <sphereGeometry args={[0.09, 6, 4]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
