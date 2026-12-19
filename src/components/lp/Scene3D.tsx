import type { CSSProperties, ReactNode } from "react";

// One isometric world for the whole page: batch files, the escrow vault,
// USDG coins and GPU servers, all drawn from the same projection so every
// section reads as a piece of one machine. World units: x runs to the right
// and down, y to the left and down, z up.

const C = 0.8660254; // cos 30
const S = 0.5; // sin 30

export function P(x: number, y: number, z: number): [number, number] {
  return [(x - y) * C, (x + y) * S - z];
}

const pts = (...p: [number, number][]) => p.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");

type BoxProps = {
  x: number;
  y: number;
  z?: number;
  w: number;
  d: number;
  h: number;
  className?: string;
  style?: CSSProperties;
  /** Drawn on the top face. Units: u along x (0..w), v along y (0..d). */
  top?: ReactNode;
  /** Drawn on the front-left face. Units: u along x (0..w), v down from the top edge (0..h). */
  left?: ReactNode;
  /** Drawn on the front-right face. Units: u from the front corner back (0..d), v down (0..h). */
  right?: ReactNode;
};

/** A solid block with its three visible faces. */
export function Box({ x, y, z = 0, w, d, h, className = "", style, top, left, right }: BoxProps) {
  const t = z + h;
  const [lx, ly] = P(x, y + d, t);
  const [rx, ry] = P(x + w, y + d, t);
  const [tx, ty] = P(x, y, t);
  return (
    <g className={`b3 ${className}`} style={style}>
      <polygon className="b3-l" points={pts(P(x, y + d, t), P(x + w, y + d, t), P(x + w, y + d, z), P(x, y + d, z))} />
      <polygon className="b3-r" points={pts(P(x + w, y, t), P(x + w, y + d, t), P(x + w, y + d, z), P(x + w, y, z))} />
      <polygon className="b3-t" points={pts(P(x, y, t), P(x + w, y, t), P(x + w, y + d, t), P(x, y + d, t))} />
      {left && <g transform={`matrix(${C} ${S} 0 1 ${lx} ${ly})`}>{left}</g>}
      {right && <g transform={`matrix(${C} ${-S} 0 1 ${rx} ${ry})`}>{right}</g>}
      {top && <g transform={`matrix(${C} ${S} ${-C} ${S} ${tx} ${ty})`}>{top}</g>}
    </g>
  );
}

/** Soft contact shadow under a block. */
export function Shadow({ x, y, w, d, spread = 10 }: { x: number; y: number; w: number; d: number; spread?: number }) {
  return (
    <polygon
      className="b3-shadow"
      points={pts(P(x - spread, y - spread * 0.2, 0), P(x + w + spread, y - spread * 0.2, 0), P(x + w + spread, y + d + spread, 0), P(x - spread * 0.2, y + d + spread, 0))}
    />
  );
}

const RX = Math.SQRT2 * C; // a circle of radius 1 seen from above
const RY = Math.SQRT2 * S;

/** A stack of coins standing at (cx, cy) on height z. */
export function Coins({
  cx,
  cy,
  z = 0,
  r,
  n,
  t = 5,
  className = "",
  style,
}: {
  cx: number;
  cy: number;
  z?: number;
  r: number;
  n: number;
  t?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const rx = r * RX;
  const ry = r * RY;
  const [bx, by] = P(cx, cy, z);
  const top = by - n * t;
  return (
    <g className={`c3 ${className}`} style={style}>
      <ellipse className="b3-shadow" cx={bx} cy={by + 3} rx={rx * 1.12} ry={ry * 1.12} />
      <path className="c3-side" d={`M${bx - rx} ${top}L${bx - rx} ${by}A${rx} ${ry} 0 0 0 ${bx + rx} ${by}L${bx + rx} ${top}Z`} />
      {Array.from({ length: n - 1 }, (_, k) => {
        const yy = by - (k + 1) * t;
        return <path key={k} className="c3-ring" d={`M${bx - rx} ${yy}A${rx} ${ry} 0 0 0 ${bx + rx} ${yy}`} />;
      })}
      <ellipse className="c3-top" cx={bx} cy={top} rx={rx} ry={ry} />
      <ellipse className="c3-rim" cx={bx} cy={top} rx={rx * 0.68} ry={ry * 0.68} />
    </g>
  );
}

/* ---------- Face art ---------- */

/** Drive bays and a status light on a server's face. */
function Bays({ w, h, lit = false }: { w: number; h: number; lit?: boolean }) {
  const bays = Math.max(2, Math.floor((w - 24) / 14));
  return (
    <>
      {Array.from({ length: bays }, (_, i) => (
        <rect key={i} className="f3-bay" x={8 + i * 14} y={h * 0.28} width={10} height={h * 0.44} rx={1.5} />
      ))}
      <circle className={lit ? "f3-led is-on" : "f3-led"} cx={w - 9} cy={h / 2} r={2.6} />
    </>
  );
}

/** Lines of a JSONL file on a sheet's top face. */
function Rows({ w, d, n = 5 }: { w: number; d: number; n?: number }) {
  const lens = [0.62, 0.48, 0.7, 0.4, 0.56, 0.66];
  const gap = (d - 16) / n;
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <g key={i}>
          <rect className="f3-key" x={10} y={10 + i * gap} width={w * 0.16} height={gap * 0.42} rx={gap * 0.21} />
          <rect className="f3-ink" x={14 + w * 0.16} y={10 + i * gap} width={w * lens[i % lens.length] - w * 0.16} height={gap * 0.42} rx={gap * 0.21} />
        </g>
      ))}
    </>
  );
}

/** The vault door on the escrow block. */
function Door({ w, h }: { w: number; h: number }) {
  const r = Math.min(w, h) * 0.32;
  const cx = w / 2;
  const cy = h / 2;
  return (
    <>
      <circle className="f3-door" cx={cx} cy={cy} r={r} />
      <circle className="f3-door-in" cx={cx} cy={cy} r={r * 0.62} />
      {[0, 60, 120].map((a) => (
        <line
          key={a}
          className="f3-spoke"
          x1={cx - Math.cos((a * Math.PI) / 180) * r * 0.5}
          y1={cy - Math.sin((a * Math.PI) / 180) * r * 0.5}
          x2={cx + Math.cos((a * Math.PI) / 180) * r * 0.5}
          y2={cy + Math.sin((a * Math.PI) / 180) * r * 0.5}
        />
      ))}
      <circle className="f3-hub" cx={cx} cy={cy} r={r * 0.14} />
    </>
  );
}

/** A server unit: one slim block with bays on both visible faces. */
export function Server({ x, y, z = 0, w, d, h, lit = false, className = "", style }: { x: number; y: number; z?: number; w: number; d: number; h: number; lit?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <Box
      x={x}
      y={y}
      z={z}
      w={w}
      d={d}
      h={h}
      className={`s3 ${lit ? "is-lit" : ""} ${className}`}
      style={style}
      left={<Bays w={w} h={h} lit={lit} />}
      right={<Bays w={d} h={h} />}
    />
  );
}

/** A GPU tower: a stack of server units. */
export function Tower({ x, y, w = 56, d = 56, units = 4, unit = 22, lit = false, className = "", style }: { x: number; y: number; w?: number; d?: number; units?: number; unit?: number; lit?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <g className={`t3 ${className}`} style={style}>
      <Shadow x={x} y={y} w={w} d={d} />
      {Array.from({ length: units }, (_, i) => (
        <Server key={i} x={x} y={y} z={i * (unit + 2)} w={w} d={d} h={unit} lit={lit && i === units - 1} />
      ))}
    </g>
  );
}

/** The escrow vault. */
export function Vault({ x, y, z = 0, w = 84, d = 84, h = 70, className = "", style }: { x: number; y: number; z?: number; w?: number; d?: number; h?: number; className?: string; style?: CSSProperties }) {
  return (
    <g className={`v3 ${className}`} style={style}>
      <Shadow x={x} y={y} w={w} d={d} />
      <Box x={x} y={y} z={z} w={w} d={d} h={h} className="v3-body" left={<Door w={w} h={h} />} />
      <Box x={x + w * 0.3} y={y + d * 0.3} z={z + h} w={w * 0.4} d={d * 0.4} h={3} className="v3-slot" />
    </g>
  );
}

/** A batch file: thin sheets with JSONL rows on the top one. */
export function FileStack({ x, y, z = 0, w = 120, d = 92, sheets = 4, gap = 9, className = "", style }: { x: number; y: number; z?: number; w?: number; d?: number; sheets?: number; gap?: number; className?: string; style?: CSSProperties }) {
  return (
    <g className={`fs3 ${className}`} style={style}>
      {Array.from({ length: sheets }, (_, i) => {
        const last = i === sheets - 1;
        return (
          <Box
            key={i}
            x={x}
            y={y}
            z={z + i * gap}
            w={w}
            d={d}
            h={3}
            className={`fs3-sheet ${last ? "is-top" : ""}`}
            style={{ "--k": i } as CSSProperties}
            top={last ? <Rows w={w} d={d} /> : undefined}
          />
        );
      })}
    </g>
  );
}

/** A floating price tag pinned above a world point. */
export function Tag({ at, label, sub, tone = "", className = "", style }: { at: [number, number, number]; label: string; sub?: string; tone?: "" | "won" | "late"; className?: string; style?: CSSProperties }) {
  const [x, y] = P(...at);
  const width = Math.max(label.length, sub ? sub.length : 0) * 7.4 + 22;
  const height = sub ? 40 : 26;
  return (
    <g className={`tg3 ${tone ? `is-${tone}` : ""} ${className}`} style={style}>
      <line className="tg3-pin" x1={x} y1={y - 4} x2={x} y2={y - 18} />
      <g transform={`translate(${x - width / 2} ${y - 18 - height})`}>
        <rect className="tg3-box" width={width} height={height} rx={7} />
        <text className="tg3-label" x={11} y={17}>
          {label}
        </text>
        {sub && (
          <text className="tg3-sub" x={11} y={32}>
            {sub}
          </text>
        )}
      </g>
    </g>
  );
}
