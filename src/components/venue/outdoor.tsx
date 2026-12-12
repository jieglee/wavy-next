"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { outerRadii, type VenueLayout } from "@/lib/venue/layout";
import type { VenuePalette } from "@/lib/venue/colors";
import { seatHash } from "@/lib/venue/crowd";

// Area luar stadion (DESIGN.md §2.7): rumput, plaza di kaki stadion, jalan lingkar beraspal, jalan setapak ke luar,
// pohon, lampu jalan, dan gedung rendah di pinggir. Semua tanpa raycast (tidak mengganggu klik section) dan posisinya
// deterministik (seatHash), jadi tampilannya sama di tiap render & tiap pengunjung.

const col = (c: string) => new THREE.Color(c);
const noRaycast = () => null;

/** Cincin elips datar (bidang XZ) antara elips dalam & luar. */
function ellipseRing(rx0: number, rz0: number, rx1: number, rz1: number, segments = 128) {
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, rx1, rz1, 0, Math.PI * 2, false, 0);
  const hole = new THREE.Path();
  hole.absellipse(0, 0, rx0, rz0, 0, Math.PI * 2, true, 0);
  shape.holes.push(hole);
  const g = new THREE.ShapeGeometry(shape, segments);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Titik di elips (rx, rz) pada sudut a. */
const onEllipse = (rx: number, rz: number, a: number) => ({ x: Math.cos(a) * rx, z: Math.sin(a) * rz });

const PATHS = 8; // jalan setapak lurus dari plaza ke luar
const pathAngle = (i: number) => (i / PATHS) * Math.PI * 2 + Math.PI / PATHS;

export function Outdoor({ layout, palette, rich }: { layout: VenueLayout; palette: VenuePalette; rich: boolean }) {
  const outer = outerRadii(layout);
  const R = Math.max(outer.rx, outer.rz);
  // jarak cincin dari kaki stadion (meter)
  const plaza = { r0: 0.5, r1: 14 };
  const road = { r0: 24, r1: 33 };
  const groundR = R * 3.4;

  const geo = useMemo(() => {
    const ring = (a: number, b: number) => ellipseRing(outer.rx + a, outer.rz + a, outer.rx + b, outer.rz + b);
    return {
      grass: new THREE.CircleGeometry(groundR, 96).rotateX(-Math.PI / 2),
      plaza: ring(plaza.r0, plaza.r1),
      road: ring(road.r0, road.r1),
      // garis tepi jalan (putih tipis) di sisi dalam & luar
      edgeIn: ring(road.r0 + 0.5, road.r0 + 0.9),
      edgeOut: ring(road.r1 - 0.9, road.r1 - 0.5),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ukuran hanya bergantung pada outer & groundR
  }, [outer.rx, outer.rz, groundR]);
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  // jalan setapak: persegi panjang dari tepi plaza sampai jauh di rumput
  const paths = useMemo(
    () =>
      Array.from({ length: PATHS }, (_, i) => {
        const a = pathAngle(i);
        const from = onEllipse(outer.rx + plaza.r1 - 1, outer.rz + plaza.r1 - 1, a);
        const len = groundR * 0.78 - Math.hypot(from.x, from.z);
        const dir = { x: Math.cos(a), z: Math.sin(a) };
        return { x: from.x + dir.x * (len / 2), z: from.z + dir.z * (len / 2), len, rotY: -a };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [outer.rx, outer.rz, groundR],
  );

  // pohon: tersebar di rumput di luar jalan lingkar, menjauhi jalan setapak
  const trees = useMemo(() => {
    const out: { x: number; z: number; s: number; h: number }[] = [];
    const target = rich ? 260 : 110;
    for (let i = 0; out.length < target && i < target * 6; i++) {
      const h1 = seatHash("tree", i, 1);
      const h2 = seatHash("tree", i, 2);
      const a = h1 * Math.PI * 2;
      const nearPath = Array.from({ length: PATHS }, (_, p) => Math.abs(Math.atan2(Math.sin(a - pathAngle(p)), Math.cos(a - pathAngle(p))))).some(
        (d) => d < 0.07,
      );
      if (nearPath) continue;
      const extra = road.r1 + 6 + h2 * (groundR * 0.72 - R - road.r1 - 6);
      const p = onEllipse(outer.rx + extra, outer.rz + extra, a);
      out.push({ ...p, s: 0.8 + seatHash("tree", i, 3) * 0.7, h: seatHash("tree", i, 4) });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outer.rx, outer.rz, groundR, rich]);

  // lampu jalan di sisi luar jalan lingkar
  const lamps = useMemo(() => {
    const n = rich ? 56 : 32;
    return Array.from({ length: n }, (_, i) => onEllipse(outer.rx + road.r1 + 1.5, outer.rz + road.r1 + 1.5, (i / n) * Math.PI * 2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outer.rx, outer.rz, rich]);

  // gedung rendah di pinggir (di antara jalan setapak)
  const buildings = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const a = pathAngle(Math.floor(i / 2)) + (i % 2 ? 0.2 : -0.2) + (seatHash("bld", i, 0) - 0.5) * 0.12;
        const extra = groundR * 0.6 - R + seatHash("bld", i, 1) * R * 0.5;
        const p = onEllipse(outer.rx + extra, outer.rz + extra, a);
        return {
          ...p,
          w: 14 + seatHash("bld", i, 2) * 16,
          d: 10 + seatHash("bld", i, 3) * 12,
          h: 8 + seatHash("bld", i, 4) * 22,
          rotY: -a,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [outer.rx, outer.rz, groundR],
  );

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const bulbRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const trunk = trunkRef.current;
    const crown = crownRef.current;
    if (!trunk || !crown) return;
    const m = new THREE.Object3D();
    const leaf = col(palette["venue-tree"]);
    const leafDark = col(palette["venue-grass-dark"]);
    trees.forEach((t, i) => {
      m.position.set(t.x, 1.2 * t.s, t.z);
      m.scale.set(t.s, t.s, t.s);
      m.rotation.set(0, 0, 0);
      m.updateMatrix();
      trunk.setMatrixAt(i, m.matrix);
      m.position.set(t.x, 3.4 * t.s, t.z);
      m.rotation.set(0, t.h * Math.PI, 0);
      m.updateMatrix();
      crown.setMatrixAt(i, m.matrix);
      crown.setColorAt(i, leaf.clone().lerp(leafDark, t.h * 0.6));
    });
    trunk.instanceMatrix.needsUpdate = true;
    crown.instanceMatrix.needsUpdate = true;
    if (crown.instanceColor) crown.instanceColor.needsUpdate = true;
    trunk.computeBoundingSphere();
    crown.computeBoundingSphere();
  }, [trees, palette]);

  useEffect(() => {
    const pole = poleRef.current;
    const bulb = bulbRef.current;
    if (!pole || !bulb) return;
    const m = new THREE.Object3D();
    lamps.forEach((l, i) => {
      m.position.set(l.x, 3, l.z);
      m.updateMatrix();
      pole.setMatrixAt(i, m.matrix);
      m.position.set(l.x, 6.1, l.z);
      m.updateMatrix();
      bulb.setMatrixAt(i, m.matrix);
    });
    pole.instanceMatrix.needsUpdate = true;
    bulb.instanceMatrix.needsUpdate = true;
    pole.computeBoundingSphere();
    bulb.computeBoundingSphere();
  }, [lamps]);

  const grass = col(palette["venue-grass"]);
  const plazaColor = col(palette["venue-plaza"]);
  const asphalt = col(palette["venue-asphalt"]);
  const line = col(palette["venue-lamp"]).lerp(new THREE.Color(1, 1, 1), 0.6);

  return (
    <group>
      <mesh geometry={geo.grass} position={[0, -0.08, 0]} raycast={noRaycast}>
        <meshStandardMaterial color={grass} roughness={1} />
      </mesh>
      <mesh geometry={geo.plaza} position={[0, -0.03, 0]} raycast={noRaycast}>
        <meshStandardMaterial color={plazaColor} roughness={0.95} />
      </mesh>
      <mesh geometry={geo.road} position={[0, -0.04, 0]} raycast={noRaycast}>
        <meshStandardMaterial color={asphalt} roughness={0.9} />
      </mesh>
      <mesh geometry={geo.edgeIn} position={[0, -0.02, 0]} raycast={noRaycast}>
        <meshBasicMaterial color={line} transparent opacity={0.55} />
      </mesh>
      <mesh geometry={geo.edgeOut} position={[0, -0.02, 0]} raycast={noRaycast}>
        <meshBasicMaterial color={line} transparent opacity={0.55} />
      </mesh>

      {paths.map((p, i) => (
        <mesh key={i} position={[p.x, -0.05, p.z]} rotation={[-Math.PI / 2, 0, p.rotY]} raycast={noRaycast}>
          <planeGeometry args={[p.len, 5]} />
          <meshStandardMaterial color={plazaColor} roughness={0.95} />
        </mesh>
      ))}

      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]} raycast={noRaycast}>
        <cylinderGeometry args={[0.25, 0.35, 2.4, 5]} />
        <meshStandardMaterial color={col(palette["venue-trunk"])} roughness={1} />
      </instancedMesh>
      <instancedMesh ref={crownRef} args={[undefined, undefined, trees.length]} raycast={noRaycast}>
        <icosahedronGeometry args={[2.1, 0]} />
        <meshStandardMaterial roughness={0.9} flatShading />
      </instancedMesh>

      <instancedMesh ref={poleRef} args={[undefined, undefined, lamps.length]} raycast={noRaycast}>
        <cylinderGeometry args={[0.12, 0.16, 6, 5]} />
        <meshStandardMaterial color={asphalt.clone().lerp(plazaColor, 0.4)} roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={bulbRef} args={[undefined, undefined, lamps.length]} raycast={noRaycast}>
        <sphereGeometry args={[0.45, 8, 6]} />
        <meshBasicMaterial color={col(palette["venue-lamp"])} toneMapped={false} />
      </instancedMesh>

      {buildings.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]} rotation={[0, b.rotY, 0]}>
          <mesh position={[0, b.h / 2, 0]} raycast={noRaycast}>
            <boxGeometry args={[b.d, b.h, b.w]} />
            <meshStandardMaterial color={col(palette["venue-building"])} roughness={0.85} />
          </mesh>
          {/* deretan jendela menyala di sisi yang menghadap stadion */}
          {Array.from({ length: Math.max(1, Math.floor(b.h / 5)) }, (_, f) => (
            <mesh key={f} position={[-b.d / 2 - 0.05, 3 + f * 5, 0]} rotation={[0, -Math.PI / 2, 0]} raycast={noRaycast}>
              <planeGeometry args={[b.w * 0.8, 1.2]} />
              <meshBasicMaterial color={col(palette["venue-window"])} transparent opacity={0.55} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
