import type { ReactNode } from "react";
import { BAND, MARK } from "./Stack";

// Small isometric blocks in the same projection as the hero stack, so the
// diagrams further down read as pieces of that same machine.
const C = 0.8660254;
const S = 0.5;

/** Top-face corners for a block centred on (x, y). */
export function isoPoints(x: number, y: number, size: number) {
  const w = size * C;
  const h = size * S;
  return { left: [x - w, y] as const, right: [x + w, y] as const, top: [x, y - h] as const, bottom: [x, y + h] as const };
}

/**
 * A slab whose top face is centred on (x, y). Children draw on the top face
 * in face units: 0..size on both axes, (0, 0) at the back corner.
 */
export function IsoSlab({
  x,
  y,
  size,
  thick = 12,
  tone = 0,
  className = "",
  children,
}: {
  x: number;
  y: number;
  size: number;
  thick?: number;
  tone?: 0 | 1 | 2;
  className?: string;
  children?: ReactNode;
}) {
  const w = size * C;
  const h = size * S;
  const top = `M${x} ${y - h}L${x + w} ${y}L${x} ${y + h}L${x - w} ${y}Z`;
  const left = `M${x - w} ${y}L${x} ${y + h}L${x} ${y + h + thick}L${x - w} ${y + thick}Z`;
  const right = `M${x} ${y + h}L${x + w} ${y}L${x + w} ${y + thick}L${x} ${y + h + thick}Z`;
  return (
    <g className={`iso ${className}`}>
      <ellipse cx={x} cy={y + h + thick + 10} rx={w * 0.8} ry={h * 0.28} className="iso-shadow" />
      <path d={left} className="iso-left" />
      <path d={right} className="iso-right" />
      <path d={top} className={`iso-top iso-top-${tone}`} />
      {children && <g transform={`matrix(${C} ${S} ${-C} ${S} ${x} ${y - h})`}>{children}</g>}
    </g>
  );
}

/** Face art: a grid of GPU chips, one of them lit. */
export function Chips({ size, n = 3, lit = -1 }: { size: number; n?: number; lit?: number }) {
  const pad = size * 0.16;
  const cell = (size - pad * 2) / n;
  return (
    <>
      {Array.from({ length: n * n }, (_, i) => (
        <rect
          key={i}
          x={pad + (i % n) * cell + cell * 0.12}
          y={pad + Math.floor(i / n) * cell + cell * 0.12}
          width={cell * 0.76}
          height={cell * 0.76}
          rx={cell * 0.14}
          className={i === lit ? "iso-chip iso-chip-on" : "iso-chip"}
        />
      ))}
    </>
  );
}

/** Face art: the Dawnbid mark, for escrow. */
export function Mark({ size }: { size: number }) {
  const k = (size * 0.62) / 268;
  const off = (size - 268 * k) / 2;
  return (
    <g transform={`translate(${off} ${off + size * 0.04}) scale(${k})`}>
      <path d={MARK} className="iso-mark" />
      <path d={BAND} className="iso-mark iso-band" />
    </g>
  );
}

/** Face art: a wallet card with a coin. */
export function Wallet({ size, tone = "pink" }: { size: number; tone?: "pink" | "green" }) {
  const p = size * 0.18;
  return (
    <>
      <rect x={p} y={p} width={size - p * 2} height={size - p * 2} rx={size * 0.08} className="iso-ink-box" />
      <circle cx={size * 0.62} cy={size * 0.62} r={size * 0.14} className={`iso-coin iso-coin-${tone}`} />
      <rect x={p * 1.6} y={p * 1.6} width={size * 0.34} height={size * 0.07} rx={size * 0.035} className="iso-ink" />
      <rect x={p * 1.6} y={p * 1.6 + size * 0.13} width={size * 0.22} height={size * 0.07} rx={size * 0.035} className="iso-ink" />
    </>
  );
}
