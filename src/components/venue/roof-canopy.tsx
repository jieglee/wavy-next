"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { outerRadii, roofHeight, type VenueLayout } from "@/lib/venue/layout";
import { CATEGORY_TOKENS, type VenuePalette } from "@/lib/venue/colors";
import { LIGHT_WHITE, type FxQuality } from "./concert-fx";

// Atap cincin seperti Camp Nou: membran tembus cahaya yang menaungi seluruh tribun, dari tepi luar stadion menjorok
// ke dalam sampai tepi lapangan, dengan lubang besar di tengah (lapangan & panggung tetap terbuka). Membran berpola
// bantalan (garis panel radial + melingkar) dan menyala lembut, dengan lampu LED di tepi dalam & tepi luar. Mode konser:
// cahaya membran & LED berganti mengikuti warna kategori. Tanpa raycast, jadi klik section di bawahnya tetap berfungsi.

const col = (c: string) => new THREE.Color(c);
const noRaycast = () => null;

const AROUND = 160; // segmen keliling
const ACROSS = 10; // segmen dari tepi luar ke tepi dalam
const PANELS = 48; // garis panel radial (pola bantalan)

export function RoofCanopy({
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
  const outer = outerRadii(layout);
  const top = roofHeight(layout);
  // tepi dalam tepat di atas tepi lapangan (batas tribun bawah), sedikit lebih rendah dari tepi luar: atap miring ke dalam
  const inner = { rx: layout.rx + 1, rz: layout.rz + 1 };
  const yOut = top + 1.5;
  const yIn = top - 2.5;
  const span = Math.max(outer.rx - inner.rx, outer.rz - inner.rz);
  const bulge = span * 0.06; // lengkung membran ke atas di tengah bentang
  const ledR = Math.max(Math.max(outer.rx, outer.rz) / 110, 0.45);

  const geo = useMemo(() => {
    // titik pada bentang: u = 0 tepi luar … 1 tepi dalam, a = sudut keliling
    const at = (u: number, a: number) => {
      const rx = outer.rx + (inner.rx - outer.rx) * u;
      const rz = outer.rz + (inner.rz - outer.rz) * u;
      const y = yOut + (yIn - yOut) * u + Math.sin(u * Math.PI) * bulge;
      return new THREE.Vector3(Math.cos(a) * rx, y, Math.sin(a) * rz);
    };
    const pos: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= ACROSS; j++) {
      for (let i = 0; i <= AROUND; i++) {
        const p = at(j / ACROSS, (i / AROUND) * Math.PI * 2);
        pos.push(p.x, p.y, p.z);
      }
    }
    const row = AROUND + 1;
    for (let j = 0; j < ACROSS; j++) {
      for (let i = 0; i < AROUND; i++) {
        const a = j * row + i;
        idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
      }
    }
    const membrane = new THREE.BufferGeometry();
    membrane.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    membrane.setIndex(idx);
    membrane.computeVertexNormals();

    // garis panel: radial (dari luar ke dalam) + dua garis melingkar → pola bantalan
    const lines: number[] = [];
    const push = (a: THREE.Vector3, b: THREE.Vector3) => lines.push(a.x, a.y + 0.05, a.z, b.x, b.y + 0.05, b.z);
    for (let k = 0; k < PANELS; k++) {
      const a = (k / PANELS) * Math.PI * 2;
      for (let j = 0; j < ACROSS; j++) push(at(j / ACROSS, a), at((j + 1) / ACROSS, a));
    }
    for (const u of [0.34, 0.67]) {
      for (let i = 0; i < AROUND; i++) push(at(u, (i / AROUND) * Math.PI * 2), at(u, ((i + 1) / AROUND) * Math.PI * 2));
    }
    const panels = new THREE.BufferGeometry();
    panels.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));

    // LED di tepi luar & tepi dalam
    const ring = (u: number) =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          Array.from({ length: 120 }, (_, i) => at(u, (i / 120) * Math.PI * 2)),
          true,
        ),
        240,
        ledR,
        6,
        true,
      );
    return { membrane, panels, leds: [ring(0), ring(1)] };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- semua ukuran turunan dari layout
  }, [layout]);
  useEffect(
    () => () => {
      geo.membrane.dispose();
      geo.panels.dispose();
      geo.leds.forEach((g) => g.dispose());
    },
    [geo],
  );

  const base = useMemo(() => col(palette["venue-haze"]).lerp(LIGHT_WHITE, 0.35), [palette]);
  const warm = useMemo(() => col(palette["venue-4"]).lerp(LIGHT_WHITE, 0.7), [palette]);
  const cycle = useMemo(() => CATEGORY_TOKENS.map((t) => col(palette[t]).lerp(LIGHT_WHITE, 0.1)), [palette]);
  const membraneMat = useRef<THREE.MeshStandardMaterial>(null);
  const ledMats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);

  // mode konser: membran menyala warna kategori yang berganti pelan (pink → merah → … seperti atap Camp Nou),
  // LED dalam & luar bergeser fase
  useFrame(({ clock }) => {
    if (!concert || !quality.animate) return;
    const t = clock.elapsedTime * 0.25;
    const mix = (shift: number, out: THREE.Color) => {
      const p = (t + shift) % cycle.length;
      const i = Math.floor(p);
      return out.copy(cycle[i]).lerp(cycle[(i + 1) % cycle.length], p - i);
    };
    const m = membraneMat.current;
    if (m) {
      mix(0, m.emissive);
      m.emissiveIntensity = 0.55;
    }
    ledMats.current.forEach((l, i) => l && mix(0.5 + i * 0.5, l.color));
  });

  const glowTint = concert ? cycle[0] : base;

  return (
    <group>
      <mesh geometry={geo.membrane} raycast={noRaycast} renderOrder={2}>
        <meshStandardMaterial
          ref={membraneMat}
          color={base}
          emissive={glowTint}
          emissiveIntensity={concert ? 0.55 : 0.18}
          transparent
          opacity={concert ? 0.5 : 0.36}
          roughness={0.55}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <lineSegments geometry={geo.panels} raycast={noRaycast} renderOrder={3}>
        <lineBasicMaterial color={LIGHT_WHITE} transparent opacity={concert ? 0.35 : 0.22} depthWrite={false} />
      </lineSegments>
      {geo.leds.map((g, i) => (
        <mesh key={i} geometry={g} raycast={noRaycast} renderOrder={4}>
          <meshBasicMaterial
            ref={(m: THREE.MeshBasicMaterial | null) => {
              ledMats.current[i] = m;
            }}
            color={concert ? cycle[(i * 3) % cycle.length] : warm}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
