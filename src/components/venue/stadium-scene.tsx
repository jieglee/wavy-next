"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { CameraControls, Stars } from "@react-three/drei";
import type CameraControlsImpl from "camera-controls";
import { buildSections, outerRadii, roofHeight, stagePlacement, type VenueLayout, type VenueSection } from "@/lib/venue/layout";
import { readVenuePalette, type VenuePalette } from "@/lib/venue/colors";
import { ellipseShapeGeometry, ledTexture, roofCurve, roofLightPositions, seatLayout, sectionGeometry } from "./geometry";

// Stadion 3D prosedural (three.js + @react-three/fiber + drei, semuanya open source). Dimuat lewat next/dynamic ssr:false.
// Performa: kursi = satu InstancedMesh, tanpa bayangan, dpr dibatasi, geometri dibuat sekali per layout.

export type StadiumSceneProps = { layout: VenueLayout; title: string };

const col = (c: string) => new THREE.Color(c);
const mix = (a: string, b: string, t: number) => col(a).lerp(col(b), t);

function Bowl({ layout, sections, palette }: { layout: VenueLayout; sections: VenueSection[]; palette: VenuePalette }) {
  const tiers = useMemo(
    () => sections.filter((s): s is Extract<VenueSection, { kind: "tier" }> => s.kind === "tier"),
    [sections]
  );
  const geometries = useMemo(() => tiers.map((s) => sectionGeometry(layout, s)), [layout, tiers]);
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries]);
  const concrete = useMemo(() => mix(palette.stage, palette["muted-foreground"], 0.35), [palette]);
  return (
    <group>
      {tiers.map((s, i) => (
        <mesh key={s.key} geometry={geometries[i]}>
          <meshStandardMaterial color={concrete} roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

function Seats({ layout, sections, palette }: { layout: VenueLayout; sections: VenueSection[]; palette: VenuePalette }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const info = useMemo(() => seatLayout(layout, sections), [layout, sections]);
  const seatColor = useMemo(() => mix(palette.stage, palette["primary-glow"], 0.45), [palette]);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    info.matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, seatColor);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [info, seatColor]);
  return (
    // raycast dimatikan: hover/klik memakai mesh section, bukan ribuan kursi
    <instancedMesh ref={ref} args={[undefined, undefined, info.matrices.length]} raycast={() => null}>
      <boxGeometry args={[0.55, 0.5, 0.5]} />
      <meshStandardMaterial roughness={0.7} />
    </instancedMesh>
  );
}

function Field({ layout, palette }: { layout: VenueLayout; palette: VenuePalette }) {
  const outer = outerRadii(layout);
  const pitch = useMemo(() => ellipseShapeGeometry(layout.rx, layout.rz), [layout.rx, layout.rz]);
  const ground = useMemo(() => ellipseShapeGeometry(outer.rx + 40, outer.rz + 40), [outer.rx, outer.rz]);
  useEffect(() => () => [pitch, ground].forEach((g) => g.dispose()), [pitch, ground]);
  return (
    <group>
      <mesh geometry={ground} position={[0, -0.05, 0]}>
        <meshStandardMaterial color={mix(palette.stage, palette.background, 0.04)} roughness={1} />
      </mesh>
      <mesh geometry={pitch} position={[0, 0.01, 0]}>
        <meshStandardMaterial
          color={layout.kind === "stadium" ? mix(palette.stage, palette.success, 0.35) : mix(palette.stage, palette["primary-glow"], 0.2)}
          roughness={0.95}
        />
      </mesh>
    </group>
  );
}

function FloorBlocks({ layout, palette }: { layout: VenueLayout; palette: VenuePalette }) {
  return (
    <group>
      {layout.floor.map((b) => (
        <mesh key={b.key} position={[b.x, 0.2, b.z]}>
          <boxGeometry args={[b.w, 0.4, b.d]} />
          <meshStandardMaterial color={mix(palette.stage, palette["muted-foreground"], 0.4)} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function Stage({ layout, palette, title }: { layout: VenueLayout; palette: VenuePalette; title: string }) {
  const st = stagePlacement(layout);
  const { width, depth, screen } = layout.stage;
  const tex = useMemo(
    () => ledTexture({ from: palette.primary, to: palette["primary-glow"], text: palette.background }, title),
    [palette, title]
  );
  useEffect(() => () => tex.dispose(), [tex]);
  const deckH = 1.6;
  return (
    <group position={[st.x, 0, st.z]} rotation={[0, st.rotationY, 0]}>
      {/* deck */}
      <mesh position={[0, deckH / 2, 0]}>
        <boxGeometry args={[depth, deckH, width]} />
        <meshStandardMaterial color={mix(palette.stage, palette.foreground, 0.08)} roughness={0.6} />
      </mesh>
      {/* rangka & layar LED di belakang deck, menghadap lapangan (+x lokal) */}
      <mesh position={[-depth / 2 - 0.6, deckH + screen.height / 2 + 1, 0]}>
        <boxGeometry args={[0.8, screen.height + 2, screen.width + 2]} />
        <meshStandardMaterial color={mix(palette.stage, palette.foreground, 0.05)} />
      </mesh>
      <mesh position={[-depth / 2 - 0.15, deckH + screen.height / 2 + 1, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[screen.width, screen.height]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {/* menara lampu kiri-kanan */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[-depth / 2, (screen.height + 6) / 2, side * (width / 2 + 1)]}>
          <boxGeometry args={[1, screen.height + 6, 1]} />
          <meshStandardMaterial color={mix(palette.stage, palette.foreground, 0.12)} />
        </mesh>
      ))}
      <pointLight position={[depth, screen.height, 0]} color={col(palette.primary)} intensity={300} distance={Math.max(width * 3, 60)} />
    </group>
  );
}

function RoofRing({ layout, palette }: { layout: VenueLayout; palette: VenuePalette }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const curve = useMemo(() => roofCurve(layout), [layout]);
  // jarak & ukuran lampu ikut skala venue (arena lebih kecil dari stadion)
  const scale = Math.max(layout.rx, layout.rz) / 66;
  const lights = useMemo(() => roofLightPositions(layout, 5 * Math.max(scale, 0.6)), [layout, scale]);
  const lightSize = 0.7 * Math.max(scale, 0.5);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const a = col(palette.primary);
    const b = col(palette["primary-glow"]);
    lights.forEach((p, i) => {
      mesh.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z));
      mesh.setColorAt(i, i % 2 ? a : b);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [lights, palette]);
  return (
    <group>
      <mesh>
        <tubeGeometry args={[curve, 256, 0.35, 6, true]} />
        <meshBasicMaterial color={mix(palette["primary-glow"], palette.primary, 0.4)} toneMapped={false} />
      </mesh>
      <instancedMesh ref={ref} args={[undefined, undefined, lights.length]} raycast={() => null}>
        <sphereGeometry args={[lightSize, 8, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/** Posisi kamera awal: miring dari sisi seberang panggung, jarak diatur supaya seluruh venue masuk layar (juga di HP). */
function useHomeView(layout: VenueLayout) {
  return useMemo(() => {
    const outer = outerRadii(layout);
    const st = stagePlacement(layout);
    const R = Math.max(outer.rx, outer.rz);
    // st.dir menunjuk dari panggung ke tengah; kamera di seberang panggung, digeser menyamping supaya tribun samping terlihat
    const dir = new THREE.Vector3(st.dir.x - st.dir.z * 0.6, 0, st.dir.z + st.dir.x * 0.6).normalize();
    return { sphere: new THREE.Sphere(new THREE.Vector3(0, roofHeight(layout) * 0.3, 0), R * 0.8), dir, R };
  }, [layout]);
}

function CameraRig({ layout, controls }: { layout: VenueLayout; controls: React.RefObject<CameraControlsImpl | null> }) {
  const home = useHomeView(layout);
  const size = useThree((s) => s.size);
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const { sphere, dir } = home;
    const eye = sphere.center.clone().add(dir.clone().multiplyScalar(home.R).setY(home.R * 0.75));
    void c.setLookAt(eye.x, eye.y, eye.z, sphere.center.x, sphere.center.y, sphere.center.z, false);
    void c.fitToSphere(sphere, false);
  }, [controls, home, size.width, size.height]);
  return null;
}

export default function StadiumScene({ layout, title }: StadiumSceneProps) {
  const palette = useMemo(() => readVenuePalette(), []);
  const sections = useMemo(() => buildSections(layout), [layout]);
  const outer = outerRadii(layout);
  const R = Math.max(outer.rx, outer.rz);
  const sky = useMemo(() => mix(palette.stage, palette["primary-glow"], 0.22), [palette]);
  const roof = roofHeight(layout);
  const controls = useRef<CameraControlsImpl>(null);

  return (
    <Canvas
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 45, near: 0.5, far: R * 12, position: [0, R, R * 2] }}
    >
      <color attach="background" args={[sky]} />
      <fog attach="fog" args={[sky, R * 4, R * 10]} />
      <Stars radius={R * 4} depth={R} count={2500} factor={6} fade speed={0} />
      <ambientLight intensity={0.55} />
      <hemisphereLight args={[col(palette["primary-glow"]), col(palette.stage), 0.6]} />
      <directionalLight position={[R, roof * 3, R * 0.5]} intensity={0.9} />
      <Field layout={layout} palette={palette} />
      <Bowl layout={layout} sections={sections} palette={palette} />
      <Seats layout={layout} sections={sections} palette={palette} />
      <FloorBlocks layout={layout} palette={palette} />
      <Stage layout={layout} palette={palette} title={title} />
      <RoofRing layout={layout} palette={palette} />
      <CameraControls ref={controls} makeDefault minDistance={4} maxDistance={R * 4} maxPolarAngle={Math.PI * 0.47} smoothTime={0.5} />
      <CameraRig layout={layout} controls={controls} />
    </Canvas>
  );
}
