"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { outerRadii, roofHeight, type VenueLayout } from "@/lib/venue/layout";
import { CATEGORY_TOKENS, type VenuePalette } from "@/lib/venue/colors";
import { LIGHT_WHITE, type FxQuality } from "./concert-fx";

// Atap kubah kaca di atas stadion (seperti stadion beratap kubah pada simulator kursi konser): cangkang kaca tembus
// pandang, rusuk tipis, dan cincin lampu LED yang mengelilingi kaca. Di mode konser warna LED berganti mengikuti warna
// kategori; di mode biasa LED putih hangat. Tanpa raycast, jadi klik section di bawahnya tetap berfungsi.

const col = (c: string) => new THREE.Color(c);
const noRaycast = () => null;

// tutup bola dari puncak sampai sudut THETA: di tepinya radius = sin(THETA), tinggi = cos(THETA)
const THETA = 1.05;
const EDGE_R = Math.sin(THETA);
const EDGE_Y = Math.cos(THETA);
const RIBS = 32;
const RINGS = [0.5, 0.88]; // posisi cincin LED (pecahan THETA dari puncak)

export function GlassRoof({
  layout,
  palette,
  concert,
  quality,
}: {
  layout: VenueLayout;
  palette: VenuePalette;
  concert: boolean;
  quality: FxQuality;
}) {
  const { rx, rz } = outerRadii(layout);
  const base = roofHeight(layout);
  const rise = Math.max(rx, rz) * 0.32;
  // skala bola satuan supaya tepi kubah tepat di cincin atap stadion
  const sx = rx / EDGE_R;
  const sz = rz / EDGE_R;
  const sy = rise / (1 - EDGE_Y);
  const y0 = base - sy * EDGE_Y;
  const ledScale = Math.max(Math.max(rx, rz) / 90, 0.6);

  const geo = useMemo(() => {
    const shell = new THREE.SphereGeometry(1, 72, 24, 0, Math.PI * 2, 0, THETA);
    // rusuk: garis meridian dari tepi ke puncak
    const rib: number[] = [];
    const steps = 24;
    for (let i = 0; i < RIBS; i++) {
      const phi = (i / RIBS) * Math.PI * 2;
      for (let s = 0; s < steps; s++) {
        for (const k of [s, s + 1]) {
          const t = (k / steps) * THETA;
          rib.push(Math.sin(t) * Math.cos(phi), Math.cos(t), Math.sin(t) * Math.sin(phi));
        }
      }
    }
    const ribs = new THREE.BufferGeometry();
    ribs.setAttribute("position", new THREE.Float32BufferAttribute(rib, 3));
    // cincin LED: tabung bercahaya di garis lintang, dibangun di ruang dunia (bukan di grup berskala) supaya tebalnya
    // rata di semua sisi
    const rings = RINGS.map((f) => {
      const t = f * THETA;
      const pts = Array.from({ length: 96 }, (_, i) => {
        const phi = (i / 96) * Math.PI * 2;
        return new THREE.Vector3(sx * Math.sin(t) * Math.cos(phi), y0 + sy * Math.cos(t), sz * Math.sin(t) * Math.sin(phi));
      });
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 192, 0.35 * ledScale, 6, true);
    });
    return { shell, ribs, rings };
  }, [sx, sy, sz, y0, ledScale]);
  useEffect(
    () => () => {
      geo.shell.dispose();
      geo.ribs.dispose();
      geo.rings.forEach((g) => g.dispose());
    },
    [geo],
  );

  const glass = useMemo(() => col(palette["venue-haze"]).lerp(LIGHT_WHITE, 0.55), [palette]);
  const warm = useMemo(() => col(palette["venue-4"]).lerp(LIGHT_WHITE, 0.7), [palette]);
  const cycle = useMemo(() => CATEGORY_TOKENS.map((t) => col(palette[t]).lerp(LIGHT_WHITE, 0.15)), [palette]);
  const ringMats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);

  // mode konser: tiap cincin berganti warna kategori secara halus, bergeser fase antar cincin
  useFrame(({ clock }) => {
    if (!concert || !quality.animate) return;
    const t = clock.elapsedTime * 0.35;
    ringMats.current.forEach((m, i) => {
      if (!m) return;
      const p = (t + i * 0.5) % cycle.length;
      const a = cycle[Math.floor(p)];
      const b = cycle[(Math.floor(p) + 1) % cycle.length];
      m.color.copy(a).lerp(b, p - Math.floor(p));
    });
  });

  return (
    <group>
      <group position={[0, y0, 0]} scale={[sx, sy, sz]}>
        <mesh geometry={geo.shell} raycast={noRaycast} renderOrder={2}>
          <meshPhysicalMaterial
            color={glass}
            transparent
            opacity={concert ? 0.11 : 0.15}
            roughness={0.08}
            metalness={0.1}
            clearcoat={1}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <lineSegments geometry={geo.ribs} raycast={noRaycast} renderOrder={3}>
          <lineBasicMaterial color={glass} transparent opacity={0.28} depthWrite={false} />
        </lineSegments>
      </group>
      {geo.rings.map((g, i) => (
        <mesh key={i} geometry={g} raycast={noRaycast} renderOrder={4}>
          <meshBasicMaterial
            ref={(m: THREE.MeshBasicMaterial | null) => {
              ringMats.current[i] = m;
            }}
            color={concert ? cycle[i % cycle.length] : warm}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
