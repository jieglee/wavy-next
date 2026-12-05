"use client";

import { useEffect, useMemo, useRef } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { CameraControls, Stars } from "@react-three/drei";
import type CameraControlsImpl from "camera-controls";
import {
  buildSections,
  outerRadii,
  roofHeight,
  seatViewpoint,
  stagePlacement,
  type VenueLayout,
  type VenueSection,
} from "@/lib/venue/layout";
import { readVenuePalette, type VenuePalette } from "@/lib/venue/colors";
import type { SectionInfo } from "@/lib/venue/sections";
import {
  ellipseShapeGeometry,
  labelTexture,
  ledTexture,
  roofCurve,
  roofLightPositions,
  seatLayout,
  sectionGeometry,
} from "./geometry";

// Stadion 3D prosedural (three.js + @react-three/fiber + drei, semuanya open source). Dimuat lewat next/dynamic ssr:false.
// Performa: kursi = satu InstancedMesh, tanpa bayangan, dpr dibatasi, geometri dibuat sekali per layout.

export type VenueView =
  { mode: "home" } | { mode: "focus" | "seat"; key: string };

export type StadiumSceneProps = {
  view: VenueView;
  layout: VenueLayout;
  title: string;
  info: Map<string, SectionInfo>;
  hovered: string | null;
  selected: string | null;
  onHover: (key: string | null, e?: PointerEvent) => void;
  onMove: (e: PointerEvent) => void;
  onSelect: (key: string) => void;
};

type Interaction = Pick<
  StadiumSceneProps,
  "info" | "hovered" | "selected" | "onHover" | "onMove" | "onSelect"
>;

const col = (c: string) => new THREE.Color(c);
const mix = (a: string, b: string, t: number) => col(a).lerp(col(b), t);

/**
 * Warna permukaan & kursi section dari status (DESIGN: kategori = warna token; habis = abu-abu;
 * belum dijual / belum dipetakan = redup). Hover & terpilih dicerahkan ke arah foreground.
 */
function sectionColors(
  palette: VenuePalette,
  s: SectionInfo | undefined,
  hovered: boolean,
  selected: boolean,
) {
  const concrete = mix(palette.stage, palette["muted-foreground"], 0.35);
  let surface: THREE.Color;
  let seat: THREE.Color;
  if (!s || s.status === "unmapped" || !s.token) {
    surface = mix(palette.stage, palette["muted-foreground"], 0.18);
    seat = mix(palette.stage, palette["muted-foreground"], 0.25);
  } else if (s.status === "soldout") {
    surface = mix(palette.stage, palette["muted-foreground"], 0.55);
    seat = mix(palette.stage, palette["muted-foreground"], 0.75);
  } else if (s.status === "offsale") {
    surface = concrete.clone().lerp(col(palette[s.token]), 0.1);
    seat = mix(palette.stage, palette[s.token], 0.18);
  } else {
    surface = concrete.clone().lerp(col(palette[s.token]), 0.6);
    // hampir habis: kursi condong ke warna peringatan
    seat =
      s.status === "low"
        ? mix(palette[s.token], palette.warning, 0.55)
        : col(palette[s.token]);
  }
  const lift = selected ? 0.6 : hovered ? 0.3 : 0;
  if (lift) {
    surface.lerp(col(palette.foreground), lift);
    seat.lerp(col(palette.foreground), lift);
  }
  return { surface, seat };
}

/** Handler pointer bersama untuk mesh section (tribun & floor). Klik setelah menggeser kamera diabaikan. */
function sectionHandlers(key: string, ix: Interaction) {
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      ix.onHover(key, e.nativeEvent);
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      ix.onMove(e.nativeEvent);
    },
    onPointerOut: () => ix.onHover(null),
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (e.delta > 6) return;
      ix.onSelect(key);
    },
  };
}

function Bowl({
  layout,
  sections,
  palette,
  ix,
}: {
  layout: VenueLayout;
  sections: VenueSection[];
  palette: VenuePalette;
  ix: Interaction;
}) {
  const tiers = useMemo(
    () =>
      sections.filter(
        (s): s is Extract<VenueSection, { kind: "tier" }> => s.kind === "tier",
      ),
    [sections],
  );
  const geometries = useMemo(
    () => tiers.map((s) => sectionGeometry(layout, s)),
    [layout, tiers],
  );
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries]);
  return (
    <group>
      {tiers.map((s, i) => (
        <mesh
          key={s.key}
          geometry={geometries[i]}
          {...sectionHandlers(s.key, ix)}
        >
          <meshStandardMaterial
            color={
              sectionColors(
                palette,
                ix.info.get(s.key),
                ix.hovered === s.key,
                ix.selected === s.key,
              ).surface
            }
            roughness={0.85}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

function Seats({
  layout,
  sections,
  palette,
  ix,
}: {
  layout: VenueLayout;
  sections: VenueSection[];
  palette: VenuePalette;
  ix: Interaction;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const info = useMemo(() => seatLayout(layout, sections), [layout, sections]);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    info.matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
  }, [info]);
  // warna kursi per section: hanya rentang instance section itu yang diubah
  const { info: sectionInfo, hovered, selected } = ix;
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (const [key, [from, to]] of info.ranges) {
      const { seat } = sectionColors(
        palette,
        sectionInfo.get(key),
        hovered === key,
        selected === key,
      );
      for (let i = from; i < to; i++) mesh.setColorAt(i, seat);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [info, palette, sectionInfo, hovered, selected]);
  return (
    // raycast dimatikan: hover/klik memakai mesh section, bukan ribuan kursi
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, info.matrices.length]}
      raycast={() => null}
    >
      <boxGeometry args={[0.55, 0.5, 0.5]} />
      <meshStandardMaterial roughness={0.7} />
    </instancedMesh>
  );
}

function Field({
  layout,
  palette,
}: {
  layout: VenueLayout;
  palette: VenuePalette;
}) {
  const outer = outerRadii(layout);
  const pitch = useMemo(
    () => ellipseShapeGeometry(layout.rx, layout.rz),
    [layout.rx, layout.rz],
  );
  const ground = useMemo(
    () => ellipseShapeGeometry(outer.rx + 40, outer.rz + 40),
    [outer.rx, outer.rz],
  );
  useEffect(
    () => () => [pitch, ground].forEach((g) => g.dispose()),
    [pitch, ground],
  );
  return (
    <group>
      <mesh geometry={ground} position={[0, -0.05, 0]}>
        <meshStandardMaterial
          color={mix(palette.stage, palette.background, 0.04)}
          roughness={1}
        />
      </mesh>
      <mesh geometry={pitch} position={[0, 0.01, 0]}>
        <meshStandardMaterial
          color={
            layout.kind === "stadium"
              ? mix(palette.stage, palette.success, 0.35)
              : mix(palette.stage, palette["primary-glow"], 0.2)
          }
          roughness={0.95}
        />
      </mesh>
    </group>
  );
}

function FloorBlocks({
  layout,
  palette,
  ix,
}: {
  layout: VenueLayout;
  palette: VenuePalette;
  ix: Interaction;
}) {
  return (
    <group>
      {layout.floor.map((b) => (
        <mesh
          key={b.key}
          position={[b.x, 0.2, b.z]}
          {...sectionHandlers(b.key, ix)}
        >
          <boxGeometry args={[b.w - 0.6, 0.4, b.d - 0.6]} />
          <meshStandardMaterial
            color={
              sectionColors(
                palette,
                ix.info.get(b.key),
                ix.hovered === b.key,
                ix.selected === b.key,
              ).seat
            }
            roughness={0.8}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Label key section (A1, VIP-1) melayang di atas section; sprite canvas, tidak ikut raycast. */
function Labels({
  layout,
  sections,
  palette,
}: {
  layout: VenueLayout;
  sections: VenueSection[];
  palette: VenuePalette;
}) {
  const textures = useMemo(
    () => sections.map((s) => labelTexture(s.key, palette.foreground)),
    [sections, palette],
  );
  useEffect(() => () => textures.forEach((t) => t.dispose()), [textures]);
  const size = Math.max(layout.rx, layout.rz) / 66;
  return (
    <group>
      {sections.map((s, i) => (
        <sprite
          key={s.key}
          position={[
            s.center.x,
            s.center.y + (s.kind === "floor" ? 2.5 : 4) * Math.max(size, 0.6),
            s.center.z,
          ]}
          scale={[6 * Math.max(size, 0.5), 3 * Math.max(size, 0.5), 1]}
          raycast={() => null}
        >
          <spriteMaterial
            map={textures[i]}
            transparent
            depthWrite={false}
            opacity={0.9}
          />
        </sprite>
      ))}
    </group>
  );
}

function Stage({
  layout,
  palette,
  title,
}: {
  layout: VenueLayout;
  palette: VenuePalette;
  title: string;
}) {
  const st = stagePlacement(layout);
  const { width, depth, screen } = layout.stage;
  const tex = useMemo(
    () =>
      ledTexture(
        {
          from: palette.primary,
          to: palette["primary-glow"],
          text: palette.background,
        },
        title,
      ),
    [palette, title],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  const deckH = 1.6;
  return (
    <group position={[st.x, 0, st.z]} rotation={[0, st.rotationY, 0]}>
      {/* deck */}
      <mesh position={[0, deckH / 2, 0]}>
        <boxGeometry args={[depth, deckH, width]} />
        <meshStandardMaterial
          color={mix(palette.stage, palette.foreground, 0.08)}
          roughness={0.6}
        />
      </mesh>
      {/* rangka & layar LED di belakang deck, menghadap lapangan (+x lokal) */}
      <mesh position={[-depth / 2 - 0.6, deckH + screen.height / 2 + 1, 0]}>
        <boxGeometry args={[0.8, screen.height + 2, screen.width + 2]} />
        <meshStandardMaterial
          color={mix(palette.stage, palette.foreground, 0.05)}
        />
      </mesh>
      <mesh
        position={[-depth / 2 - 0.15, deckH + screen.height / 2 + 1, 0]}
        rotation={[0, Math.PI / 2, 0]}
      >
        <planeGeometry args={[screen.width, screen.height]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {/* menara lampu kiri-kanan */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[
            -depth / 2,
            (screen.height + 6) / 2,
            side * (width / 2 + 1),
          ]}
        >
          <boxGeometry args={[1, screen.height + 6, 1]} />
          <meshStandardMaterial
            color={mix(palette.stage, palette.foreground, 0.12)}
          />
        </mesh>
      ))}
      <pointLight
        position={[depth, screen.height, 0]}
        color={col(palette.primary)}
        intensity={300}
        distance={Math.max(width * 3, 60)}
      />
    </group>
  );
}

function RoofRing({
  layout,
  palette,
}: {
  layout: VenueLayout;
  palette: VenuePalette;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const curve = useMemo(() => roofCurve(layout), [layout]);
  // jarak & ukuran lampu ikut skala venue (arena lebih kecil dari stadion)
  const scale = Math.max(layout.rx, layout.rz) / 66;
  const lights = useMemo(
    () => roofLightPositions(layout, 5 * Math.max(scale, 0.6)),
    [layout, scale],
  );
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
        <meshBasicMaterial
          color={mix(palette["primary-glow"], palette.primary, 0.4)}
          toneMapped={false}
        />
      </mesh>
      <instancedMesh
        ref={ref}
        args={[undefined, undefined, lights.length]}
        raycast={() => null}
      >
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
    const dir = new THREE.Vector3(
      st.dir.x - st.dir.z * 0.6,
      0,
      st.dir.z + st.dir.x * 0.6,
    ).normalize();
    return {
      sphere: new THREE.Sphere(
        new THREE.Vector3(0, roofHeight(layout) * 0.3, 0),
        R * 0.8,
      ),
      dir,
      R,
    };
  }, [layout]);
}

/**
 * Kamera mengikuti mode tampilan:
 *  home  : seluruh venue (jarak menyesuaikan ukuran layar)
 *  focus : terbang ke section terpilih, dilihat dari atas lapangan
 *  seat  : posisi duduk di section, menghadap layar panggung; geser = menoleh (target 1 m di depan mata), zoom dikunci
 */
function CameraRig({
  layout,
  sections,
  view,
  controls,
}: {
  layout: VenueLayout;
  sections: VenueSection[];
  view: VenueView;
  controls: React.RefObject<CameraControlsImpl | null>;
}) {
  const home = useHomeView(layout);
  const size = useThree((s) => s.size);
  const first = useRef(true);
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const animate = !first.current;
    first.current = false;
    const section =
      view.mode === "home"
        ? undefined
        : sections.find((s) => s.key === view.key);
    if (view.mode === "seat" && section) {
      const { eye, target } = seatViewpoint(layout, section);
      const dir = new THREE.Vector3(
        target.x - eye.x,
        target.y - eye.y,
        target.z - eye.z,
      ).normalize();
      void c.setLookAt(
        eye.x,
        eye.y,
        eye.z,
        eye.x + dir.x,
        eye.y + dir.y,
        eye.z + dir.z,
        animate,
      );
      return;
    }
    if (view.mode === "focus" && section) {
      const t = section.center;
      const st = stagePlacement(layout);
      // tribun: dari arah tengah lapangan; floor: dari sisi yang membelakangi panggung
      const inward = new THREE.Vector3(-t.x, 0, -t.z).normalize();
      const away =
        section.kind === "tier"
          ? inward
          : new THREE.Vector3(st.dir.x, 0, st.dir.z);
      const eye = new THREE.Vector3(t.x, t.y, t.z)
        .addScaledVector(away, home.R * 0.7)
        .setY(t.y + home.R * 0.45);
      void c.setLookAt(eye.x, eye.y, eye.z, t.x, t.y, t.z, animate);
      return;
    }
    const { sphere, dir } = home;
    const eye = sphere.center.clone().add(
      dir
        .clone()
        .multiplyScalar(home.R)
        .setY(home.R * 0.75),
    );
    void c.setLookAt(
      eye.x,
      eye.y,
      eye.z,
      sphere.center.x,
      sphere.center.y,
      sphere.center.z,
      animate,
    );
    void c.fitToSphere(sphere, animate);
    // view sengaja dibandingkan per nilai (mode + key) supaya objek baru dengan isi sama tidak memicu terbang ulang
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    controls,
    home,
    layout,
    sections,
    view.mode,
    view.mode === "home" ? null : view.key,
    size.width,
    size.height,
  ]);
  return null;
}

export default function StadiumScene({
  layout,
  title,
  view,
  ...ix
}: StadiumSceneProps) {
  const palette = useMemo(() => readVenuePalette(), []);
  const sections = useMemo(() => buildSections(layout), [layout]);
  const outer = outerRadii(layout);
  const R = Math.max(outer.rx, outer.rz);
  const sky = useMemo(
    () => mix(palette.stage, palette["primary-glow"], 0.22),
    [palette],
  );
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
      <hemisphereLight
        args={[col(palette["primary-glow"]), col(palette.stage), 0.6]}
      />
      <directionalLight position={[R, roof * 3, R * 0.5]} intensity={0.9} />
      <Field layout={layout} palette={palette} />
      <Bowl layout={layout} sections={sections} palette={palette} ix={ix} />
      <Seats layout={layout} sections={sections} palette={palette} ix={ix} />
      <FloorBlocks layout={layout} palette={palette} ix={ix} />
      <Labels layout={layout} sections={sections} palette={palette} />
      <Stage layout={layout} palette={palette} title={title} />
      <RoofRing layout={layout} palette={palette} />
      {/* mode duduk: jarak dikunci ~1 m sehingga geser = menoleh, tidak bisa zoom keluar dari kursi */}
      <CameraControls
        ref={controls}
        makeDefault
        minDistance={view.mode === "seat" ? 0.5 : 4}
        maxDistance={view.mode === "seat" ? 1 : R * 4}
        maxPolarAngle={view.mode === "seat" ? Math.PI : Math.PI * 0.47}
        smoothTime={0.5}
      />
      <CameraRig
        layout={layout}
        sections={sections}
        view={view}
        controls={controls}
      />
    </Canvas>
  );
}
