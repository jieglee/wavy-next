"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CATEGORY_TOKENS, type VenuePalette } from "@/lib/venue/colors";
import { seatHash } from "@/lib/venue/crowd";
import { LIGHT_WHITE } from "./concert-fx";

// Isi taman supaya terasa hidup (DESIGN.md §2.7): genangan cahaya di bawah lampu taman, petak bunga warna-warni,
// air mancur di kolam, pengunjung yang berjalan di jalan setapak & plaza, dan mobil yang melaju di jalan lingkar.
// Posisi deterministik (seatHash); gerakan hanya saat animasi diizinkan (prefers-reduced-motion → diam). Tanpa raycast.

const col = (c: string) => new THREE.Color(c);
const noRaycast = () => null;
const TAU = Math.PI * 2;

export type LifePath = { dir: { x: number; z: number }; from: { x: number; z: number }; len: number };

export function OutdoorLife({
  rx,
  rz,
  plazaMid,
  roadLanes,
  paths,
  pond,
  lamps,
  palette,
  rich,
  animate,
}: {
  rx: number;
  rz: number;
  /** jarak tengah plaza dari kaki stadion */
  plazaMid: number;
  /** jarak dua lajur jalan lingkar dari kaki stadion */
  roadLanes: [number, number];
  paths: LifePath[];
  pond: { x: number; z: number; rx: number; rz: number };
  lamps: { x: number; z: number }[];
  palette: VenuePalette;
  rich: boolean;
  animate: boolean;
}) {
  const colors = useMemo(() => CATEGORY_TOKENS.map((t) => col(palette[t])), [palette]);

  // ---------- genangan cahaya lampu ----------
  const poolRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = poolRef.current;
    if (!mesh) return;
    const m = new THREE.Object3D();
    m.rotation.set(-Math.PI / 2, 0, 0);
    lamps.forEach((l, i) => {
      m.position.set(l.x, 0.02, l.z);
      m.updateMatrix();
      mesh.setMatrixAt(i, m.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [lamps]);

  // ---------- petak bunga: di tepi kolam & di kiri-kanan pintu jalan setapak ----------
  const flowers = useMemo(() => {
    const out: { x: number; z: number; c: number; s: number }[] = [];
    const n = rich ? 140 : 70;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const r = 3.2 + seatHash("flower", i, 0) * 1.6;
      out.push({ x: pond.x + Math.cos(a) * (pond.rx + r), z: pond.z + Math.sin(a) * (pond.rz + r), c: i % colors.length, s: 0.8 + seatHash("flower", i, 1) * 0.5 });
    }
    paths.forEach((p, pi) => {
      const nx = -p.dir.z;
      const nz = p.dir.x;
      for (const side of [-1, 1]) {
        for (let k = 0; k < (rich ? 26 : 12); k++) {
          const t = 2 + seatHash("bed", pi * 2 + side, k) * 9;
          const off = 4 + seatHash("bed", pi * 2 + side, k + 50) * 2.5;
          out.push({
            x: p.from.x + p.dir.x * t + nx * side * off,
            z: p.from.z + p.dir.z * t + nz * side * off,
            c: (pi + k) % colors.length,
            s: 0.7 + seatHash("bed", k, pi) * 0.5,
          });
        }
      }
    });
    return out;
  }, [pond, paths, rich, colors.length]);
  const flowerRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = flowerRef.current;
    if (!mesh) return;
    const m = new THREE.Object3D();
    flowers.forEach((f, i) => {
      m.position.set(f.x, 0.35 * f.s, f.z);
      m.scale.setScalar(f.s);
      m.updateMatrix();
      mesh.setMatrixAt(i, m.matrix);
      mesh.setColorAt(i, colors[f.c].clone().lerp(LIGHT_WHITE, 0.15));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [flowers, colors]);

  // ---------- pengunjung: berjalan di jalan setapak (bolak-balik) & mengitari plaza ----------
  const walkers = useMemo(() => {
    const n = rich ? 280 : 110;
    return Array.from({ length: n }, (_, i) => {
      const h = seatHash("walk", i, 0);
      const onPlaza = h < 0.45;
      return {
        onPlaza,
        path: i % paths.length,
        lane: (seatHash("walk", i, 1) - 0.5) * 3.6,
        phase: seatHash("walk", i, 2),
        speed: (0.6 + seatHash("walk", i, 3) * 0.8) * (seatHash("walk", i, 4) < 0.5 ? 1 : -1),
        c: Math.floor(seatHash("walk", i, 5) * colors.length),
        dark: seatHash("walk", i, 6) < 0.55,
      };
    });
  }, [paths.length, rich, colors.length]);
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);

  // ---------- mobil di jalan lingkar: dua lajur berlawanan arah ----------
  const cars = useMemo(() => {
    const n = rich ? 30 : 14;
    return Array.from({ length: n }, (_, i) => ({
      lane: i % 2,
      phase: seatHash("car", i, 0),
      speed: 0.012 + seatHash("car", i, 1) * 0.008,
      c: Math.floor(seatHash("car", i, 2) * 5),
    }));
  }, [rich]);
  const carRef = useRef<THREE.InstancedMesh>(null);
  const headLightRef = useRef<THREE.InstancedMesh>(null);
  const tailLightRef = useRef<THREE.InstancedMesh>(null);
  const carColors = useMemo(
    () => [LIGHT_WHITE.clone().multiplyScalar(0.85), col(palette["venue-sky"]), colors[1], colors[4], col(palette["muted-foreground"])],
    [palette, colors],
  );

  // warna pengunjung & mobil (sekali); posisi diperbarui tiap frame
  useEffect(() => {
    const body = bodyRef.current;
    const head = headRef.current;
    const car = carRef.current;
    if (!body || !head || !car) return;
    const dark = col(palette["venue-sky"]);
    const skin = col(palette["venue-haze"]).lerp(col(palette.warning), 0.35).lerp(LIGHT_WHITE, 0.3);
    walkers.forEach((w, i) => {
      body.setColorAt(i, w.dark ? dark.clone().lerp(colors[w.c], 0.25) : colors[w.c].clone().lerp(LIGHT_WHITE, 0.1));
      head.setColorAt(i, skin);
    });
    cars.forEach((c, i) => car.setColorAt(i, carColors[c.c]));
    for (const mesh of [body, head, car]) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [walkers, cars, colors, carColors, palette]);

  const place = useMemo(() => {
    const m = new THREE.Object3D();
    const ellipse = (e: number, a: number) => ({ x: Math.cos(a) * (rx + e), z: Math.sin(a) * (rz + e) });
    return (time: number) => {
      const body = bodyRef.current;
      const head = headRef.current;
      const car = carRef.current;
      const hl = headLightRef.current;
      const tl = tailLightRef.current;
      if (!body || !head || !car || !hl || !tl) return;
      walkers.forEach((w, i) => {
        let x: number;
        let z: number;
        let rot: number;
        if (w.onPlaza) {
          const a = (w.phase * TAU + time * 0.006 * w.speed) % TAU;
          const p = ellipse(plazaMid + w.lane, a);
          x = p.x;
          z = p.z;
          rot = -a + (w.speed > 0 ? Math.PI : 0);
        } else {
          const path = paths[w.path];
          const u = (w.phase + time * 0.012 * w.speed) % 1;
          const t = (u < 0 ? u + 1 : u) * path.len;
          x = path.from.x + path.dir.x * t - path.dir.z * w.lane;
          z = path.from.z + path.dir.z * t + path.dir.x * w.lane;
          rot = -Math.atan2(path.dir.z, path.dir.x) + (w.speed > 0 ? 0 : Math.PI);
        }
        // sedikit naik-turun seperti langkah
        const bob = animate ? Math.abs(Math.sin(time * 6 + w.phase * 20)) * 0.06 : 0;
        m.rotation.set(0, rot, 0);
        m.scale.set(1, 1, 1);
        m.position.set(x, 0.75 + bob, z);
        m.updateMatrix();
        body.setMatrixAt(i, m.matrix);
        m.position.set(x, 1.55 + bob, z);
        m.updateMatrix();
        head.setMatrixAt(i, m.matrix);
      });
      cars.forEach((c, i) => {
        const dirSign = c.lane === 0 ? 1 : -1;
        const a = (((c.phase + time * c.speed * dirSign) % 1) + 1) % 1 * TAU;
        const e = roadLanes[c.lane];
        const p = ellipse(e, a);
        // arah gerak = turunan elips × arah lajur
        const tx = -Math.sin(a) * (rx + e) * dirSign;
        const tz = Math.cos(a) * (rz + e) * dirSign;
        const len = Math.hypot(tx, tz) || 1;
        const fx = tx / len;
        const fz = tz / len;
        const rot = -Math.atan2(fz, fx);
        m.rotation.set(0, rot, 0);
        m.position.set(p.x, 0.7, p.z);
        m.updateMatrix();
        car.setMatrixAt(i, m.matrix);
        m.position.set(p.x + fx * 2.2, 0.75, p.z + fz * 2.2);
        m.updateMatrix();
        hl.setMatrixAt(i, m.matrix);
        m.position.set(p.x - fx * 2.2, 0.75, p.z - fz * 2.2);
        m.updateMatrix();
        tl.setMatrixAt(i, m.matrix);
      });
      for (const mesh of [body, head, car, hl, tl]) mesh.instanceMatrix.needsUpdate = true;
    };
  }, [walkers, cars, paths, plazaMid, roadLanes, rx, rz, animate]);

  // posisi awal (juga untuk mode tanpa animasi)
  useEffect(() => {
    place(0);
    for (const mesh of [bodyRef.current, headRef.current, carRef.current, headLightRef.current, tailLightRef.current])
      mesh?.computeBoundingSphere();
  }, [place]);
  useFrame(({ clock }) => {
    if (animate) place(clock.elapsedTime);
  });

  // ---------- air mancur ----------
  const sprayRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const s = sprayRef.current;
    if (!s || !animate) return;
    const k = 1 + Math.sin(clock.elapsedTime * 2.2) * 0.12;
    s.scale.set(1, k, 1);
  });

  const lamp = col(palette["venue-lamp"]);
  const water = col(palette["venue-water"]).lerp(LIGHT_WHITE, 0.55);

  return (
    <group>
      <instancedMesh ref={poolRef} args={[undefined, undefined, lamps.length]} raycast={noRaycast}>
        <circleGeometry args={[5.5, 20]} />
        <meshBasicMaterial color={lamp} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>

      <instancedMesh ref={flowerRef} args={[undefined, undefined, flowers.length]} raycast={noRaycast}>
        <icosahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial roughness={0.7} emissive={LIGHT_WHITE} emissiveIntensity={0.06} />
      </instancedMesh>

      <instancedMesh ref={bodyRef} args={[undefined, undefined, walkers.length]} raycast={noRaycast}>
        <capsuleGeometry args={[0.26, 0.85, 2, 6]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[undefined, undefined, walkers.length]} raycast={noRaycast}>
        <sphereGeometry args={[0.2, 7, 5]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>

      <instancedMesh ref={carRef} args={[undefined, undefined, cars.length]} raycast={noRaycast}>
        <boxGeometry args={[4.2, 1.3, 1.9]} />
        <meshStandardMaterial roughness={0.35} metalness={0.4} />
      </instancedMesh>
      <instancedMesh ref={headLightRef} args={[undefined, undefined, cars.length]} raycast={noRaycast}>
        <boxGeometry args={[0.25, 0.3, 1.6]} />
        <meshBasicMaterial color={LIGHT_WHITE} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={tailLightRef} args={[undefined, undefined, cars.length]} raycast={noRaycast}>
        <boxGeometry args={[0.25, 0.3, 1.6]} />
        <meshBasicMaterial color={colors[1]} toneMapped={false} />
      </instancedMesh>

      {/* air mancur di tengah kolam: kolam kecil, semburan, dan cincin cahaya */}
      <group position={[pond.x, 0, pond.z]}>
        <mesh position={[0, 0.3, 0]} raycast={noRaycast}>
          <cylinderGeometry args={[3.2, 3.6, 0.6, 24]} />
          <meshStandardMaterial color={col(palette["venue-plaza"])} roughness={0.9} />
        </mesh>
        <mesh ref={sprayRef} position={[0, 4.1, 0]} rotation={[Math.PI, 0, 0]} raycast={noRaycast}>
          <coneGeometry args={[1.6, 7, 16, 1, true]} />
          <meshBasicMaterial color={water} transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.62, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
          <ringGeometry args={[3.4, 4.4, 32]} />
          <meshBasicMaterial color={water} transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
