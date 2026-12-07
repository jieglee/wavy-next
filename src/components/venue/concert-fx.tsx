"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import {
  outerRadii,
  roofHeight,
  stagePlacement,
  type VenueLayout,
} from "@/lib/venue/layout";
import type { VenuePalette } from "@/lib/venue/colors";
import { roofCurve, roofLightPositions } from "./geometry";

// Efek "Mode konser" (DESIGN.md §2.7). Semua prosedural tanpa aset luar dan tanpa video/gambar berhak cipta:
// lautan lightstick (THREE.Points + shader, satu draw call), layar LED animasi (canvas), lampu sorot (kerucut
// volumetrik sederhana), laser tipis, kabut, figur siluet generik, lampu atap. `animate` false (reduced motion /
// mode hemat) membekukan semua gerak; `rich` false (FPS rendah) membuang kerucut, laser, dan kabut.

export type FxQuality = { animate: boolean; rich: boolean };

const col = (c: string) => new THREE.Color(c);
/** Putih cahaya (bukan token UI: lampu panggung selalu putih, apa pun tema halaman). */
export const LIGHT_WHITE = new THREE.Color(1, 1, 1);

// ---------- lautan lightstick ----------

export type LightstickData = { positions: Float32Array; colors: Float32Array; phases: Float32Array };

const STICK_VERT = /* glsl */ `
  attribute vec3 color;
  attribute float phase;
  uniform float uTime;
  uniform float uSize;
  uniform float uAnim;
  uniform float uPixel;
  varying vec3 vColor;
  varying float vI;
  void main() {
    vec3 p = position;
    float wave = sin(uTime * 1.7 + p.x * 0.07 + p.z * 0.035);
    float twinkle = sin(uTime * 3.1 + phase * 6.2831);
    p.y += 0.22 * wave * uAnim;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vI = mix(1.0, 0.74 + 0.16 * wave + 0.1 * twinkle, uAnim);
    vColor = color;
    gl_PointSize = clamp(uSize * uPixel * (1500.0 / -mv.z), 3.0 * uPixel, 40.0 * uPixel);
    gl_Position = projectionMatrix * mv;
  }
`;
const STICK_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vI;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.28, 0.05, d);
    float glow = smoothstep(0.5, 0.0, d);
    float a = (glow * glow * 0.7 + core) * vI;
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor * (0.8 + 0.8 * core), a);
  }
`;

/** Titik cahaya lightstick penonton: satu THREE.Points, kedip/gelombang di shader (tanpa update per titik di JS). */
export function Lightsticks({ data, quality, size }: { data: LightstickData; quality: FxQuality; size: number }) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(data.positions, 3));
    g.setAttribute("color", new THREE.BufferAttribute(data.colors, 3));
    g.setAttribute("phase", new THREE.BufferAttribute(data.phases, 1));
    g.computeBoundingSphere();
    return g;
  }, [data]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSize: { value: size },
          uAnim: { value: 1 },
          uPixel: { value: 1 },
        },
        vertexShader: STICK_VERT,
        fragmentShader: STICK_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [size],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  // objek three diubah tiap frame lewat ref (bukan nilai render)
  const matRef = useRef<THREE.ShaderMaterial | null>(null);
  useEffect(() => {
    matRef.current = material;
  }, [material]);
  useFrame(({ clock, gl }) => {
    const m = matRef.current;
    if (!m) return;
    m.uniforms.uAnim.value = quality.animate ? 1 : 0;
    m.uniforms.uPixel.value = gl.getPixelRatio();
    if (quality.animate) m.uniforms.uTime.value = clock.elapsedTime;
  });
  return <points geometry={geometry} material={material} raycast={() => null} frustumCulled={false} />;
}

// ---------- layar LED ----------

/**
 * Konten layar LED: gradien bergerak + visualizer batang + judul event, digambar ke canvas.
 * Diperbarui ~12 fps saat animasi aktif (cukup untuk kesan hidup, murah di CPU); diam = sekali gambar.
 */
function useLedTexture(palette: VenuePalette, title: string, animate: boolean) {
  const canvas = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 240;
    return c;
  }, []);
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [canvas]);
  useEffect(() => () => texture.dispose(), [texture]);
  const colors = useMemo(
    () => [palette["venue-1"], palette["venue-6"], palette["venue-5"], palette["venue-3"]],
    [palette],
  );
  const texRef = useRef<THREE.CanvasTexture | null>(null);
  useEffect(() => {
    texRef.current = texture;
  }, [texture]);
  const draw = (t: number) => {
    const tex = texRef.current;
    const ctx = tex ? (tex.image as HTMLCanvasElement).getContext("2d") : null;
    if (!tex) return;
    if (!ctx) return;
    const { width: w, height: h } = canvas;
    const k = Math.floor(t / 4) % colors.length;
    const g = ctx.createLinearGradient(0, 0, w, h);
    const shift = (Math.sin(t * 0.6) + 1) / 2;
    g.addColorStop(0, colors[k]);
    g.addColorStop(0.45 + shift * 0.3, colors[(k + 1) % colors.length]);
    g.addColorStop(1, colors[(k + 2) % colors.length]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // cincin cahaya berdenyut
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = "white";
    ctx.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      const r = ((t * 60 + i * 80) % 240) + 20;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // visualizer batang di bawah
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = "white";
    const bars = 40;
    const bw = w / bars;
    for (let i = 0; i < bars; i++) {
      const v =
        0.25 +
        0.35 * Math.abs(Math.sin(t * 2.3 + i * 0.45)) +
        0.25 * Math.abs(Math.sin(t * 3.7 + i * 0.9));
      const bh = v * h * 0.45;
      ctx.fillRect(i * bw + 2, h - bh, bw - 4, bh);
    }
    // garis piksel LED
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = palette.stage;
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "white";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 44px Poppins, system-ui, sans-serif";
    ctx.shadowColor = palette.stage;
    ctx.shadowBlur = 12;
    ctx.fillText(title.length > 26 ? `${title.slice(0, 25)}…` : title, w / 2, h * 0.38);
    ctx.shadowBlur = 0;
    tex.needsUpdate = true;
  };
  const last = useRef(-1);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (last.current < 0 || (animate && t - last.current > 1 / 12)) {
      last.current = t;
      draw(animate ? t : 1.3);
    }
  });
  return texture;
}

// ---------- kerucut lampu sorot ----------

const CONE_VERT = /* glsl */ `
  varying float vAlong;
  void main() {
    vAlong = uv.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const CONE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlong;
  void main() {
    float a = pow(vAlong, 1.6) * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`;

function coneMaterial(color: THREE.Color, opacity: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uOpacity: { value: opacity } },
    vertexShader: CONE_VERT,
    fragmentShader: CONE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** Kerucut terbuka dengan puncak di titik asal, mengarah ke -y sepanjang `length`. */
function useConeGeometry(radius: number, length: number) {
  const g = useMemo(() => {
    const c = new THREE.ConeGeometry(radius, length, 24, 1, true);
    c.translate(0, -length / 2, 0);
    return c;
  }, [radius, length]);
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

function Spotlights({
  count,
  span,
  height,
  reach,
  palette,
  animate,
}: {
  count: number;
  span: number;
  height: number;
  reach: number;
  palette: VenuePalette;
  animate: boolean;
}) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const geometry = useConeGeometry(reach * 0.22, reach);
  const materials = useMemo(
    () =>
      Array.from({ length: count }, (_, i) =>
        coneMaterial(i % 3 === 0 ? LIGHT_WHITE.clone() : col(palette[i % 2 ? "venue-6" : "venue-1"]), 0.16),
      ),
    [count, palette],
  );
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);
  useFrame(({ clock }) => {
    const t = animate ? clock.elapsedTime : 0.8;
    refs.current.forEach((g, i) => {
      if (!g) return;
      // condong ke arah penonton (+x lokal) lalu menyapu kiri-kanan
      g.rotation.z = 0.55 + 0.25 * Math.sin(t * 0.7 + i);
      g.rotation.x = 0.45 * Math.sin(t * 0.5 + i * 1.7);
    });
  });
  return (
    <group>
      {materials.map((m, i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={[0, height, (i / Math.max(1, count - 1) - 0.5) * span]}
        >
          <mesh geometry={geometry} material={m} raycast={() => null} />
        </group>
      ))}
    </group>
  );
}

function Lasers({
  count,
  length,
  height,
  palette,
  animate,
}: {
  count: number;
  length: number;
  height: number;
  palette: VenuePalette;
  animate: boolean;
}) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const geometry = useMemo(() => {
    const g = new THREE.BoxGeometry(length, 0.07, 0.07);
    g.translate(length / 2, 0, 0);
    return g;
  }, [length]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const materials = useMemo(
    () =>
      [palette["venue-5"], palette["venue-1"]].map(
        (c) =>
          new THREE.MeshBasicMaterial({
            color: col(c),
            transparent: true,
            opacity: 0.55,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          }),
      ),
    [palette],
  );
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);
  useFrame(({ clock }) => {
    const t = animate ? clock.elapsedTime : 1.1;
    refs.current.forEach((g, i) => {
      if (!g) return;
      const base = (i / Math.max(1, count - 1) - 0.5) * 1.1;
      g.rotation.y = base + 0.35 * Math.sin(t * 0.9 + i * 0.6);
      g.rotation.z = 0.12 + 0.06 * Math.sin(t * 1.3 + i);
    });
  });
  return (
    <group position={[0, height, 0]}>
      {Array.from({ length: count }, (_, i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <mesh geometry={geometry} material={materials[i % 2]} raycast={() => null} />
        </group>
      ))}
    </group>
  );
}

/** Kabut/haze di depan panggung: beberapa sprite tekstur radial, bergeser pelan. */
function Haze({ width, palette, animate }: { width: number; palette: VenuePalette; animate: boolean }) {
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, palette["venue-haze"]);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [palette]);
  useEffect(() => () => texture.dispose(), [texture]);
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  const puffs = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => ({
        x: 4 + (i % 2) * width * 0.25,
        z: (i / 4 - 0.5) * width * 0.9,
        y: 3 + (i % 3) * 1.5,
        s: width * (0.5 + (i % 3) * 0.15),
      })),
    [width],
  );
  useFrame(({ clock }) => {
    if (!animate) return;
    const t = clock.elapsedTime;
    refs.current.forEach((sp, i) => {
      if (sp) sp.position.z = puffs[i].z + Math.sin(t * 0.15 + i) * 3;
    });
  });
  return (
    <group>
      {puffs.map((p, i) => (
        <sprite
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={[p.x, p.y, p.z]}
          scale={[p.s, p.s * 0.45, 1]}
          raycast={() => null}
        >
          <spriteMaterial map={texture} transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
    </group>
  );
}

/** Figur siluet generik di atas deck (bukan meniru artis mana pun): kapsul + kepala, bergoyang pelan. */
function Performers({ width, deckH, animate, palette }: { width: number; deckH: number; animate: boolean; palette: VenuePalette }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const spots = useMemo(() => [-0.22, 0, 0.22].map((f, i) => ({ z: f * width, x: i === 1 ? 1.2 : -0.4 })), [width]);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: col(palette.stage) }), [palette]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ clock }) => {
    if (!animate) return;
    const t = clock.elapsedTime;
    refs.current.forEach((g, i) => {
      if (!g) return;
      g.rotation.x = 0.08 * Math.sin(t * 2 + i * 2);
      g.position.y = deckH + Math.abs(Math.sin(t * 2.6 + i)) * 0.12;
    });
  });
  return (
    <group>
      {spots.map((s, i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={[s.x, deckH, s.z]}
        >
          <mesh position={[0, 1.0, 0]} material={material} raycast={() => null}>
            <capsuleGeometry args={[0.34, 1.2, 4, 10]} />
          </mesh>
          <mesh position={[0, 2.05, 0]} material={material} raycast={() => null}>
            <sphereGeometry args={[0.27, 12, 10]} />
          </mesh>
          {/* lengan terangkat (mikrofon/gitar tidak digambar: tetap generik) */}
          <mesh position={[0, 1.7, i % 2 ? 0.45 : -0.45]} rotation={[i % 2 ? -0.6 : 0.6, 0, 0]} material={material} raycast={() => null}>
            <capsuleGeometry args={[0.09, 0.8, 3, 6]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Panggung konser: deck, rangka & truss, layar LED animasi, menara LED samping, lampu sorot, laser, kabut, siluet. */
export function ConcertStage({
  layout,
  palette,
  title,
  concert,
  quality,
}: {
  layout: VenueLayout;
  palette: VenuePalette;
  title: string;
  concert: boolean;
  quality: FxQuality;
}) {
  const st = stagePlacement(layout);
  const { width, depth, screen } = layout.stage;
  const animate = concert && quality.animate;
  const led = useLedTexture(palette, title, animate);
  const deckH = 1.6;
  const screenY = deckH + screen.height / 2 + 1;
  const trussY = deckH + screen.height + 3;
  const frame = col(palette.stage).lerp(col(palette["venue-haze"]), 0.12);
  const scale = Math.max(layout.rx, layout.rz) / 66;
  return (
    <group position={[st.x, 0, st.z]} rotation={[0, st.rotationY, 0]}>
      <mesh position={[0, deckH / 2, 0]}>
        <boxGeometry args={[depth, deckH, width]} />
        <meshStandardMaterial color={frame} roughness={0.5} metalness={0.2} />
      </mesh>
      {/* tepi deck menyala */}
      <mesh position={[depth / 2 + 0.02, deckH - 0.1, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[width, 0.18]} />
        <meshBasicMaterial color={col(palette["venue-1"])} toneMapped={false} />
      </mesh>
      {/* rangka & layar LED di belakang deck, menghadap lapangan (+x lokal) */}
      <mesh position={[-depth / 2 - 0.6, screenY, 0]}>
        <boxGeometry args={[0.8, screen.height + 2, screen.width + 2]} />
        <meshStandardMaterial color={frame} />
      </mesh>
      <mesh position={[-depth / 2 - 0.15, screenY, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[screen.width, screen.height]} />
        <meshBasicMaterial map={led} toneMapped={false} />
      </mesh>
      {/* truss atas */}
      <mesh position={[0, trussY, 0]}>
        <boxGeometry args={[0.6, 0.6, width + 2]} />
        <meshStandardMaterial color={frame} metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[depth / 2 - 0.5, trussY, 0]}>
        <boxGeometry args={[0.6, 0.6, width + 2]} />
        <meshStandardMaterial color={frame} metalness={0.4} roughness={0.4} />
      </mesh>
      {/* menara LED samping */}
      {[-1, 1].map((side) => (
        <group key={side} position={[-depth / 2 + 1, 0, side * (width / 2 + 1.5)]}>
          <mesh position={[0, trussY / 2, 0]}>
            <boxGeometry args={[1.2, trussY, 2.4]} />
            <meshStandardMaterial color={frame} />
          </mesh>
          <mesh position={[0.62, trussY / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[2, trussY - 2]} />
            <meshBasicMaterial map={led} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {concert && <Performers width={width} deckH={deckH} animate={animate} palette={palette} />}
      {concert && quality.rich && (
        <>
          <group position={[depth / 2 - 0.5, 0, 0]}>
            <Spotlights count={6} span={width} height={trussY} reach={trussY + 26 * scale} palette={palette} animate={animate} />
          </group>
          <group position={[depth / 2, 0, 0]}>
            <Lasers count={8} length={110 * Math.max(scale, 0.5)} height={deckH + 0.6} palette={palette} animate={animate} />
          </group>
          <Haze width={width} palette={palette} animate={animate} />
        </>
      )}
      <pointLight position={[depth + 4, screen.height, 0]} color={col(palette["venue-1"])} intensity={concert ? 900 : 300} distance={Math.max(width * 4, 80)} decay={1.6} />
      <pointLight position={[depth + 2, trussY, 0]} color={LIGHT_WHITE} intensity={concert ? 500 : 200} distance={Math.max(width * 3, 60)} decay={1.6} />
    </group>
  );
}

/** Cincin atap: tabung menyala + lampu sorot atap (bola terang) yang mengarah ke lapangan. */
export function RoofLights({ layout, palette, concert, quality }: { layout: VenueLayout; palette: VenuePalette; concert: boolean; quality: FxQuality }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const curve = useMemo(() => roofCurve(layout), [layout]);
  const scale = Math.max(layout.rx, layout.rz) / 66;
  const lights = useMemo(() => roofLightPositions(layout, 5 * Math.max(scale, 0.6)), [layout, scale]);
  const lightSize = 0.8 * Math.max(scale, 0.5);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const warm = LIGHT_WHITE.clone();
    const tint = col(palette["venue-6"]).lerp(warm, 0.4);
    lights.forEach((p, i) => {
      mesh.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z));
      mesh.setColorAt(i, concert && i % 3 === 0 ? tint : warm);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [lights, palette, concert]);
  const y = roofHeight(layout);
  const { rx, rz } = outerRadii(layout);
  const beams = useMemo(() => {
    const n = 8;
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + 0.2;
      return { x: rx * Math.cos(a), z: rz * Math.sin(a), a };
    });
  }, [rx, rz]);
  const beamGeo = useConeGeometry(Math.max(rx, rz) * 0.18, y * 1.6);
  const beamMat = useMemo(() => coneMaterial(LIGHT_WHITE.clone(), 0.07), []);
  useEffect(() => () => beamMat.dispose(), [beamMat]);
  return (
    <group>
      <mesh>
        <tubeGeometry args={[curve, 256, 0.4, 6, true]} />
        <meshBasicMaterial color={col(palette["venue-6"]).lerp(col(palette["venue-1"]), 0.4)} toneMapped={false} />
      </mesh>
      <instancedMesh ref={ref} args={[undefined, undefined, lights.length]} raycast={() => null}>
        <sphereGeometry args={[lightSize, 8, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {concert &&
        quality.rich &&
        beams.map((b, i) => (
          // miring ke tengah lapangan
          <group key={i} position={[b.x, y, b.z]} rotation={[0, -b.a, 0]}>
            <group rotation={[0, 0, -0.6]}>
              <mesh geometry={beamGeo} material={beamMat} raycast={() => null} />
            </group>
          </group>
        ))}
    </group>
  );
}
