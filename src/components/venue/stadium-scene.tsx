"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CameraControls, PerformanceMonitor } from "@react-three/drei";
import type CameraControlsImpl from "camera-controls";
import {
  buildSections,
  outerRadii,
  roofHeight,
  seatEyePose,
  seatViewpoint,
  stagePlacement,
  type Point3,
  type SeatPose,
  type VenueLayout,
  type VenueSection,
} from "@/lib/venue/layout";
import { readVenuePalette, type VenuePalette } from "@/lib/venue/colors";
import type { SectionInfo } from "@/lib/venue/sections";
import { sectionSeats, type SeatSpot } from "@/lib/venue/seats";
import { PREVIEW_H, PREVIEW_W, type SeatState } from "@/lib/venue/seat-pick";
import { ellipseShapeGeometry, labelTexture, sectionGeometry } from "./geometry";
import { ConcertStage, LIGHT_WHITE, Lightsticks, RoofLights, type FxQuality } from "./concert-fx";
import { RoofCanopy } from "./roof-canopy";
import {
  buildLightsticks,
  concreteColor,
  Audience,
  CrowdSeats,
  DetailSeats,
  NearChairs,
  YouAreHere,
  type SeatBoard,
  type SectionSpots,
} from "./seat-models";

// Stadion 3D prosedural (three.js + @react-three/fiber + drei, semuanya open source). Dimuat lewat next/dynamic ssr:false.
// Suasana konser & kursi: DESIGN.md §2.7. Performa: kursi & lightstick masing-masing satu draw call (instanced / points),
// tanpa bayangan, dpr dibatasi, geometri dibuat sekali per layout; FPS rendah -> efek dikurangi otomatis.

/** seat: layar penuh dari mata penonton; `eye` = kursi bernomor tertentu, tanpa eye = tengah section. */
export type VenueView =
  | { mode: "home" }
  | { mode: "focus"; key: string }
  | { mode: "seat"; key: string; eye?: Point3 };

/** Kursi detail section yang sedang di-zoom (hanya untuk kategori per kursi). */
export type SeatDetail = {
  key: string;
  seats: SeatSpot[];
  state: (row: number, seat: number) => SeatState;
  hovered: string | null;
  onHover: (spot: SeatSpot | null, e?: PointerEvent) => void;
  onPick: (spot: SeatSpot) => void;
};

export type SceneQuality = "high" | "low";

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
  seatDetail?: SeatDetail | null;
  /** status kursi bernomor semua section (peta stadion) */
  board: SeatBoard;
  /** Mode konser: lightstick, LED animasi, lampu sorot, laser, kabut */
  concert: boolean;
  /** prefers-reduced-motion: semua gerak dibekukan */
  reducedMotion: boolean;
  quality: SceneQuality;
  onQualityDrop?: () => void;
  onFps?: (fps: number) => void;
  /** penanda "Kamu di sini" */
  marker?: { spot: Point3; label: string } | null;
  /** jendela pratinjau: pose kamera kedua (null = tidak terlihat, tidak dirender) */
  preview?: SeatPose | null;
  previewCanvas?: RefObject<HTMLCanvasElement | null>;
};

type Interaction = Pick<StadiumSceneProps, "info" | "hovered" | "selected" | "onHover" | "onMove" | "onSelect">;

const col = (c: string) => new THREE.Color(c);
const mix = (a: string, b: string, t: number) => col(a).lerp(col(b), t);

/**
 * Langit di luar stadion: tekstur gradasi (indigo → ungu → biru) dengan cahaya pink di atas & kiri bawah dan biru di
 * kanan bawah, dipakai sebagai scene.background (ikut juga di pratinjau dari kursi). Mode polos sedikit lebih terang.
 * Stadion, kursi, dan warna kategori tidak berubah.
 */
function useBackdrop(palette: VenuePalette, concert: boolean) {
  const texture = useMemo(() => {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const g = canvas.getContext("2d");
    if (!g) return null;
    const lin = g.createLinearGradient(0, 0, 0, size);
    lin.addColorStop(0, palette["venue-backdrop-top"]);
    lin.addColorStop(0.55, palette["venue-backdrop-mid"]);
    lin.addColorStop(1, palette["venue-backdrop-bottom"]);
    g.fillStyle = lin;
    g.fillRect(0, 0, size, size);
    const glow = (x: number, y: number, r: number, color: string) => {
      const rad = g.createRadialGradient(x, y, 0, x, y, r);
      rad.addColorStop(0, color);
      rad.addColorStop(1, "transparent");
      g.fillStyle = rad;
      g.fillRect(0, 0, size, size);
    };
    glow(size * 0.5, 0, size * 0.6, palette["venue-glow-pink"]);
    glow(size, size, size * 0.65, palette["venue-glow-blue"]);
    glow(0, size * 0.9, size * 0.5, palette["venue-glow-pink"]);
    if (!concert) {
      g.globalAlpha = 0.14;
      g.fillStyle = palette["venue-haze"];
      g.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [palette, concert]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

/** Warna permukaan tribun/floor dari status section (kategori = warna cerah; habis = abu; tidak dijual = redup). */
function surfaceColor(palette: VenuePalette, s: SectionInfo | undefined, hovered: boolean, selected: boolean) {
  const concrete = concreteColor(palette);
  let c: THREE.Color;
  if (!s || s.status === "unmapped" || !s.token) c = concrete;
  else if (s.status === "soldout") c = concrete.lerp(col(palette["muted-foreground"]), 0.3);
  else if (s.status === "offsale") c = concrete.lerp(col(palette[s.token]), 0.18);
  else c = concrete.lerp(col(palette[s.token]), 0.78);
  const lift = selected ? 0.45 : hovered ? 0.28 : 0;
  if (lift) c.lerp(LIGHT_WHITE, lift);
  return c;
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

function Bowl({ layout, sections, palette, ix }: { layout: VenueLayout; sections: VenueSection[]; palette: VenuePalette; ix: Interaction }) {
  const tiers = useMemo(
    () => sections.filter((s): s is Extract<VenueSection, { kind: "tier" }> => s.kind === "tier"),
    [sections],
  );
  const geometries = useMemo(() => tiers.map((s) => sectionGeometry(layout, s)), [layout, tiers]);
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries]);
  return (
    <group>
      {tiers.map((s, i) => (
        <mesh key={s.key} geometry={geometries[i]} {...sectionHandlers(s.key, ix)}>
          <meshStandardMaterial
            color={surfaceColor(palette, ix.info.get(s.key), ix.hovered === s.key, ix.selected === s.key)}
            vertexColors
            roughness={0.8}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Garis tepi persegi panjang (bidang XZ) seukuran w × d, berpusat di titik asal. */
function rectOutline(w: number, d: number) {
  const x = w / 2;
  const z = d / 2;
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([-x, 0, -z, x, 0, -z, x, 0, -z, x, 0, z, x, 0, z, -x, 0, z, -x, 0, z, -x, 0, -z], 3),
  );
  return g;
}

function FloorBlocks({ layout, palette, ix }: { layout: VenueLayout; palette: VenuePalette; ix: Interaction }) {
  // seperti peta kursi konser: tiap blok floor dibingkai garis kuning tipis
  const outlines = useMemo(() => layout.floor.map((b) => rectOutline(b.w - 0.2, b.d - 0.2)), [layout.floor]);
  useEffect(() => () => outlines.forEach((g) => g.dispose()), [outlines]);
  const line = col(palette["venue-4"]);
  return (
    <group>
      {layout.floor.map((b, i) => (
        <group key={b.key} position={[b.x, 0, b.z]}>
          <mesh position={[0, 0.1, 0]} {...sectionHandlers(b.key, ix)}>
            <boxGeometry args={[b.w - 0.6, 0.2, b.d - 0.6]} />
            <meshStandardMaterial
              color={surfaceColor(palette, ix.info.get(b.key), ix.hovered === b.key, ix.selected === b.key)}
              roughness={0.7}
            />
          </mesh>
          <lineSegments geometry={outlines[i]} position={[0, 0.24, 0]} raycast={() => null}>
            <lineBasicMaterial color={line} toneMapped={false} />
          </lineSegments>
        </group>
      ))}
    </group>
  );
}

function Field({ layout, palette, concert }: { layout: VenueLayout; palette: VenuePalette; concert: boolean }) {
  const pitch = useMemo(() => ellipseShapeGeometry(layout.rx, layout.rz), [layout.rx, layout.rz]);
  const outer = outerRadii(layout);
  const groundR = Math.max(outer.rx, outer.rz) * 8;
  useEffect(() => () => pitch.dispose(), [pitch]);
  return (
    <group>
      {/* fokus ke stadion: di luar stadion hanya lantai gelap polos yang menyatu dengan langit */}
      <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[groundR, 64]} />
        <meshStandardMaterial color={col(palette["venue-ground"])} roughness={1} />
      </mesh>
      <mesh geometry={pitch} position={[0, 0.01, 0]}>
        <meshStandardMaterial
          color={
            concert
              ? mix(palette["venue-sky"], palette["venue-haze"], 0.22)
              : layout.kind === "stadium"
                ? mix(palette["venue-sky"], palette.success, 0.4)
                : mix(palette["venue-sky"], palette["venue-haze"], 0.3)
          }
          roughness={0.9}
        />
      </mesh>
    </group>
  );
}

/** FPS rata-rata per detik (ditampilkan/diukur untuk laporan; juga di window.__venueFps). */
function FpsMeter({ onFps }: { onFps?: (fps: number) => void }) {
  const acc = useRef({ frames: 0, since: 0 });
  useFrame(({ clock }) => {
    const a = acc.current;
    a.frames++;
    const t = clock.elapsedTime;
    if (t - a.since >= 1) {
      const fps = Math.round(a.frames / (t - a.since));
      a.frames = 0;
      a.since = t;
      (window as unknown as { __venueFps?: number }).__venueFps = fps;
      onFps?.(fps);
    }
  });
  return null;
}

/**
 * Kamera kedua untuk jendela pratinjau: render ke target resolusi rendah lalu disalin ke <canvas> 2D di panel.
 * Hanya dirender saat pose berubah (sudah di-debounce pemanggil) dan saat jendela terlihat (pose tidak null).
 */
function PreviewRenderer({
  pose,
  canvas,
}: {
  pose: SeatPose | null;
  canvas: RefObject<HTMLCanvasElement | null>;
}) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useMemo(
    () => new THREE.PerspectiveCamera(60, PREVIEW_W / PREVIEW_H, 0.3, 4000),
    [],
  );
  const target = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(PREVIEW_W, PREVIEW_H);
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    return rt;
  }, []);
  useEffect(() => () => target.dispose(), [target]);
  const dirty = useRef(true);
  useEffect(() => {
    dirty.current = true;
  }, [pose]);
  useFrame(() => {
    const out = canvas.current;
    if (!dirty.current || !pose || !out) return;
    dirty.current = false;
    camera.position.set(pose.eye.x, pose.eye.y, pose.eye.z);
    camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
    camera.updateMatrixWorld();
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(target);
    gl.render(scene, camera);
    gl.setRenderTarget(prev);
    const buf = new Uint8Array(PREVIEW_W * PREVIEW_H * 4);
    gl.readRenderTargetPixels(target, 0, 0, PREVIEW_W, PREVIEW_H, buf);
    const ctx = out.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(PREVIEW_W, PREVIEW_H);
    const stride = PREVIEW_W * 4;
    // WebGL membaca dari bawah: balik baris
    for (let y = 0; y < PREVIEW_H; y++)
      img.data.set(buf.subarray((PREVIEW_H - 1 - y) * stride, (PREVIEW_H - y) * stride), y * stride);
    ctx.putImageData(img, 0, 0);
  });
  return null;
}

/** Label key section (A1, VIP-1) melayang di atas section; sprite canvas, tidak ikut raycast. */
function Labels({
  layout,
  sections,
}: {
  layout: VenueLayout;
  sections: VenueSection[];
}) {
  const textures = useMemo(
    () => sections.map((s) => labelTexture(s.key, "white")),
    [sections],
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
  pose,
  close,
  controls,
}: {
  layout: VenueLayout;
  sections: VenueSection[];
  view: VenueView;
  pose: SeatPose | null;
  /** section kursi bernomor: kamera lebih dekat supaya kursi bisa diklik */
  close: boolean;
  controls: React.RefObject<CameraControlsImpl | null>;
}) {
  const home = useHomeView(layout);
  const size = useThree((s) => s.size);
  const first = useRef(true);
  // dibandingkan per nilai (mode + key), bukan objek view, supaya objek baru dengan isi sama tidak memicu terbang ulang
  const mode = view.mode;
  const viewKey = view.mode === "home" ? null : view.key;
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const animate = !first.current;
    first.current = false;
    const section = viewKey
      ? sections.find((s) => s.key === viewKey)
      : undefined;
    if (mode === "seat" && pose) {
      const { eye, target } = pose;
      const dir = new THREE.Vector3(
        target.x - eye.x,
        target.y - eye.y,
        target.z - eye.z,
      ).normalize();
      // sedikit menunduk (~12°) supaya deretan kursi di depan ikut terlihat bersama panggung
      dir.y -= 0.22;
      dir.normalize();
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
    if (mode === "focus" && section) {
      const t = section.center;
      const st = stagePlacement(layout);
      // tribun: dari arah tengah lapangan; floor: dari sisi yang membelakangi panggung
      const inward = new THREE.Vector3(-t.x, 0, -t.z).normalize();
      const away =
        section.kind === "tier"
          ? inward
          : new THREE.Vector3(st.dir.x, 0, st.dir.z);
      const eye = new THREE.Vector3(t.x, t.y, t.z)
        .addScaledVector(away, home.R * (close ? 0.3 : 0.7))
        .setY(t.y + home.R * (close ? 0.26 : 0.45));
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
  }, [
    controls,
    home,
    layout,
    sections,
    mode,
    viewKey,
    pose,
    close,
    size.width,
    size.height,
  ]);
  return null;
}

/** Pose kamera mode duduk (kursi bernomor atau tengah section). */
function useSeatPose(layout: VenueLayout, sections: VenueSection[], view: VenueView) {
  const key = view.mode === "seat" ? view.key : null;
  const eye = view.mode === "seat" ? view.eye : undefined;
  const ex = eye?.x;
  const ey = eye?.y;
  const ez = eye?.z;
  return useMemo(() => {
    if (!key) return null;
    if (ex !== undefined && ey !== undefined && ez !== undefined)
      return seatEyePose(layout, { x: ex, y: ey, z: ez });
    const section = sections.find((s) => s.key === key);
    return section ? seatViewpoint(layout, section) : null;
  }, [layout, sections, key, ex, ey, ez]);
}

/** Batas menoleh dari kursi: ±60° kiri-kanan, ±25° atas-bawah dari arah ke panggung. */
function lookLimits(pose: SeatPose | null) {
  if (!pose) return null;
  const dx = pose.eye.x - pose.target.x;
  const dy = pose.eye.y - pose.target.y;
  const dz = pose.eye.z - pose.target.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  // offset kamera terhadap target-nya = kebalikan arah pandang
  const az = Math.atan2(dx, dz);
  const polar = Math.acos(dy / len);
  return {
    minAzimuth: az - Math.PI / 3,
    maxAzimuth: az + Math.PI / 3,
    minPolar: Math.max(0.05, polar - 0.45),
    maxPolar: Math.min(Math.PI - 0.05, polar + 0.45),
  };
}

export default function StadiumScene({
  layout,
  title,
  view,
  seatDetail,
  board,
  concert,
  reducedMotion,
  quality,
  onQualityDrop,
  onFps,
  marker,
  preview,
  previewCanvas,
  ...ix
}: StadiumSceneProps) {
  const palette = useMemo(() => readVenuePalette(), []);
  const sections = useMemo(() => buildSections(layout), [layout]);
  const all = useMemo<SectionSpots[]>(
    () => sections.map((s) => ({ key: s.key, kind: s.kind, spots: sectionSeats(layout, s.key) })),
    [layout, sections],
  );
  const outer = outerRadii(layout);
  const R = Math.max(outer.rx, outer.rz);
  const scale = Math.max(layout.rx, layout.rz) / 66;
  const fx: FxQuality = { animate: !reducedMotion, rich: quality === "high" };
  const sky = useMemo(
    () => (concert ? col(palette["venue-sky"]) : mix(palette["venue-sky"], palette["venue-haze"], 0.3)),
    [palette, concert],
  );
  // kabut sewarna lantai luar supaya tepi lantai hilang ke latar gelap dan perhatian tetap di stadion
  const fogColor = useMemo(() => col(palette["venue-ground"]).lerp(col(palette["venue-backdrop-mid"]), 0.35), [palette]);
  const backdrop = useBackdrop(palette, concert);
  const roof = roofHeight(layout);
  const controls = useRef<CameraControlsImpl>(null);
  const pose = useSeatPose(layout, sections, view);
  const limits = lookLimits(pose);
  const sticks = useMemo(
    () => (concert ? buildLightsticks(all, ix.info, board, palette) : null),
    // board.version mewakili isi board.state
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [concert, all, ix.info, board.version, palette],
  );
  const seatView = view.mode === "seat" && pose;
  const hideNear = seatView ? { x: pose.eye.x, z: pose.eye.z, r: 14 } : null;
  const detailInfo = seatDetail ? ix.info.get(seatDetail.key) : undefined;

  return (
    <Canvas
      dpr={quality === "high" ? [1, 1.75] : 1}
      gl={{ antialias: quality === "high", powerPreference: "high-performance" }}
      camera={{ fov: 45, near: 0.3, far: R * 12, position: [0, R, R * 2] }}
    >
      <PerformanceMonitor onDecline={onQualityDrop} flipflops={1} />
      <FpsMeter onFps={onFps} />
      {backdrop ? <primitive attach="background" object={backdrop} /> : <color attach="background" args={[sky]} />}
      <fog attach="fog" args={[fogColor, R * 1.6, R * 5]} />
      <ambientLight intensity={concert ? 0.95 : 1.25} />
      <hemisphereLight args={[col(palette["venue-haze"]), col(palette["venue-sky"]), concert ? 0.9 : 1.1]} />
      <directionalLight position={[R, roof * 3, R * 0.5]} intensity={1.2} />
      <directionalLight position={[-R, roof * 2, -R * 0.4]} intensity={0.5} color={col(palette["venue-6"])} />
      <Field layout={layout} palette={palette} concert={concert} />
      <Bowl layout={layout} sections={sections} palette={palette} ix={ix} />
      <FloorBlocks layout={layout} palette={palette} ix={ix} />
      <CrowdSeats
        all={all}
        info={ix.info}
        board={board}
        palette={palette}
        concert={concert}
        hovered={ix.hovered}
        selected={ix.selected}
        hide={seatDetail?.key ?? null}
        hideNear={hideNear}
      />
      <Audience all={all} info={ix.info} board={board} palette={palette} concert={concert} hideNear={hideNear} />
      {seatDetail && (
        <DetailSeats
          sectionKey={seatDetail.key}
          seats={seatDetail.seats}
          state={seatDetail.state}
          hovered={seatDetail.hovered}
          info={detailInfo}
          palette={palette}
          onHover={seatDetail.onHover}
          onPick={seatDetail.onPick}
        />
      )}
      {seatView && (
        <NearChairs all={all} info={ix.info} board={board} palette={palette} eye={pose.eye} target={pose.target} concert={concert} />
      )}
      {sticks && sticks.phases.length > 0 && <Lightsticks data={sticks} quality={fx} size={0.9 * Math.max(scale, 0.7)} />}
      {marker && view.mode !== "seat" && (
        <YouAreHere spot={marker.spot} label={marker.label} palette={palette} animate={fx.animate} scale={Math.max(scale, 0.45)} />
      )}
      {previewCanvas && <PreviewRenderer pose={preview ?? null} canvas={previewCanvas} />}
      {view.mode !== "seat" && <Labels layout={layout} sections={sections} />}
      <ConcertStage layout={layout} palette={palette} title={title} concert={concert} quality={fx} />
      <RoofLights layout={layout} palette={palette} concert={concert} quality={fx} />
      {/* atap cincin ala Camp Nou (menaungi tribun, tengah terbuka); disembunyikan saat memilih kursi di satu section
          supaya kursinya tidak tertutup */}
      {view.mode !== "focus" && <RoofCanopy layout={layout} palette={palette} concert={concert} quality={fx} />}
      {/* mode duduk: jarak dikunci ~1 m sehingga geser = menoleh, tidak bisa zoom keluar dari kursi */}
      <CameraControls
        ref={controls}
        makeDefault
        minDistance={view.mode === "seat" ? 0.5 : 4}
        maxDistance={view.mode === "seat" ? 1 : R * 4}
        minPolarAngle={limits ? limits.minPolar : 0}
        maxPolarAngle={limits ? limits.maxPolar : Math.PI * 0.47}
        minAzimuthAngle={limits ? limits.minAzimuth : -Infinity}
        maxAzimuthAngle={limits ? limits.maxAzimuth : Infinity}
        smoothTime={0.5}
      />
      <CameraRig layout={layout} sections={sections} view={view} pose={pose} close={!!seatDetail} controls={controls} />
    </Canvas>
  );
}
