"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import {
  buildSections,
  ellipsePoint,
  outerRadii,
  stagePlacement,
  type VenueLayout,
  type VenueSection,
} from "@/lib/venue/layout";

// Peta venue 2D tampak atas (SVG). Dipakai sebagai minimap pemilih section dan sebagai peta pemetaan di backstage.
// Warna diberikan pemanggil lewat `paint` (nilai var(--token)), tidak ada hex di sini.

export type SectionPaint = { fill: string; opacity: number };

function arcPath(
  layout: VenueLayout,
  s: Extract<VenueSection, { kind: "tier" }>,
) {
  const steps = Math.max(4, Math.ceil(((s.a1 - s.a0) * 180) / Math.PI / 4));
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const p = ellipsePoint(layout, s.a0 + ((s.a1 - s.a0) * i) / steps, s.inner);
    pts.push(`${p.x.toFixed(2)},${p.z.toFixed(2)}`);
  }
  for (let i = steps; i >= 0; i--) {
    const p = ellipsePoint(layout, s.a0 + ((s.a1 - s.a0) * i) / steps, s.outer);
    pts.push(`${p.x.toFixed(2)},${p.z.toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
}

export function VenueMap2D({
  layout,
  paint,
  selected,
  onSelect,
  showLabels = false,
  ariaLabel,
  className,
}: {
  layout: VenueLayout;
  paint: (key: string) => SectionPaint;
  /** key section yang disorot (garis tepi) */
  selected?: ReadonlySet<string> | string | null;
  onSelect?: (key: string) => void;
  showLabels?: boolean;
  ariaLabel: string;
  className?: string;
}) {
  const sections = useMemo(() => buildSections(layout), [layout]);
  const shapes = useMemo(
    () =>
      sections.map((s) => ({
        s,
        d: s.kind === "tier" ? arcPath(layout, s) : null,
      })),
    [layout, sections],
  );
  const outer = outerRadii(layout);
  const stage = stagePlacement(layout);
  const pad = 3;
  const isSelected = (key: string) =>
    typeof selected === "string"
      ? selected === key
      : (selected?.has(key) ?? false);
  const stroke = Math.max(outer.rx, outer.rz) / 120;

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`${-outer.rx - pad} ${-outer.rz - pad} ${(outer.rx + pad) * 2} ${(outer.rz + pad) * 2}`}
      className={cn("block h-auto w-full", className)}
    >
      <ellipse
        cx={0}
        cy={0}
        rx={layout.rx}
        ry={layout.rz}
        className="fill-white/5"
      />
      {/* panggung */}
      <rect
        x={stage.x - layout.stage.depth / 2}
        y={stage.z - layout.stage.width / 2}
        width={layout.stage.depth}
        height={layout.stage.width}
        transform={`rotate(${(-stage.rotationY * 180) / Math.PI} ${stage.x} ${stage.z})`}
        className="fill-white/70"
        rx={1}
      />
      {shapes.map(({ s, d }) => {
        const p = paint(s.key);
        const sel = isSelected(s.key);
        const common = {
          fill: p.fill,
          fillOpacity: p.opacity,
          stroke: sel ? "var(--foreground)" : "var(--stage)",
          strokeWidth: sel ? stroke * 3 : stroke,
          className: cn(onSelect && "cursor-pointer hover:brightness-125"),
          onClick: onSelect ? () => onSelect(s.key) : undefined,
        };
        return (
          <g key={s.key}>
            <title>{s.key}</title>
            {d ? (
              <path d={d} {...common} />
            ) : s.kind === "floor" ? (
              <rect
                x={s.x - s.w / 2}
                y={s.z - s.d / 2}
                width={s.w}
                height={s.d}
                rx={0.8}
                {...common}
              />
            ) : null}
            {showLabels && (
              <text
                x={s.center.x}
                y={s.center.z}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={Math.max(outer.rx, outer.rz) / 30}
                className="pointer-events-none select-none fill-white font-bold"
              >
                {s.key}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
