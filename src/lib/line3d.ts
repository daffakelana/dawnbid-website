// Line-drawn 3D for the landing page: a small projection engine on a 2D canvas,
// no library. Shapes are redrawn at the current zoom, so lines stay sharp at any
// distance. Faces are filled with translucent paper, which is what makes the
// hidden edges read as faint lines.

const { sin, cos, PI, min, max } = Math;
const TAU = PI * 2;

export type P3 = readonly [number, number, number];
/** Screen x, screen y, depth (larger is farther away). */
export type Projected = [number, number, number];
export type Camera = (p: P3) => Projected;
type G = CanvasRenderingContext2D;

export const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
};
/** Eased progress of p between a and b. */
export const span = (p: number, a: number, b: number) => ease((p - a) / (b - a));

export type Skin = { edge: string; det: string; hid: string; paper: string; pa: number };

const LIGHT: Skin = { edge: "#38403e", det: "#98a29f", hid: "#d3d9d7", paper: "#ffffff", pa: 0.8 };
const DARK: Skin = { edge: "#cfd8d5", det: "#6f7a77", hid: "#3a4240", paper: "#202423", pa: 0.82 };
export const skinFor = (dark: boolean) => (dark ? DARK : LIGHT);

/** The three logo greens, then the pale mint the site already uses. */
export const RAMP = ["#00835f", "#00b97c", "#0cdda0", "#c4f5e4"] as const;

/* ---------- Camera ---------- */

// x runs right and away, z runs right and towards the viewer, y is up.
export function camera(o: {
  yaw?: number;
  pitch?: number;
  scale?: number;
  x?: number;
  y?: number;
  /** Distance for perspective; 0 keeps parallel lines parallel. */
  f?: number;
  at?: P3;
}): Camera {
  const { yaw = 0, pitch = 0.5, scale = 100, x = 0, y = 0, f = 0, at = [0, 0, 0] } = o;
  const cy = cos(yaw);
  const sy = sin(yaw);
  const cp = cos(pitch);
  const sp = sin(pitch);
  return (p) => {
    const X = p[0] - at[0];
    const Y = p[1] - at[1];
    const Z = p[2] - at[2];
    const a = X * cy + Z * sy;
    const d = X * sy - Z * cy;
    const z = d * cp - Y * sp;
    const k = f ? f / max(0.05, f + z) : 1;
    return [x + a * scale * k, y - (Y * cp + d * sp) * scale * k, z];
  };
}

/** The same camera, for points given relative to an object at `pos` turned by `ry`. */
export function placed(cam: Camera, pos: P3, ry = 0): Camera {
  const c = cos(ry);
  const s = sin(ry);
  return (p) => cam([p[0] * c + p[2] * s + pos[0], p[1] + pos[1], p[2] * c - p[0] * s + pos[2]]);
}

export function trace(g: G, q: ArrayLike<Projected>, close = false) {
  g.beginPath();
  for (let i = 0; i < q.length; i++) {
    if (i) g.lineTo(q[i][0], q[i][1]);
    else g.moveTo(q[i][0], q[i][1]);
  }
  if (close) g.closePath();
}

/** Signed area on screen: its sign says whether a face looks at the viewer. */
function area(q: Projected[]) {
  let a = 0;
  for (let i = 0; i < q.length; i++) {
    const b = q[(i + 1) % q.length];
    a += q[i][0] * b[1] - b[0] * q[i][1];
  }
  return a;
}

/* ---------- Any solid ---------- */

export type Paint = string | CanvasGradient;
export type Line = { pts: P3[]; close: boolean };
/** Lines for one color, drawn as a single path. */
export function wires(g: G, P: Camera, list: readonly Line[], color: string, width = 0.75) {
  g.beginPath();
  for (const l of list) {
    l.pts.forEach((p, i) => {
      const q = P(p);
      if (i) g.lineTo(q[0], q[1]);
      else g.moveTo(q[0], q[1]);
    });
    if (l.close) g.closePath();
  }
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

/** Corners of a rectangle with round corners, clockwise. */
export function rounded(w: number, d: number, r: number, steps = 3): [number, number][] {
  const out: [number, number][] = [];
  for (let c = 0; c < 4; c++) {
    const sx = c === 0 || c === 3 ? 1 : -1;
    const sz = c < 2 ? 1 : -1;
    for (let i = 0; i <= steps; i++) {
      const a = ((c + i / steps) * PI) / 2;
      out.push([sx * (w / 2 - r) + r * cos(a), sz * (d / 2 - r) + r * sin(a)]);
    }
  }
  return out;
}

const turns = (p: P3, q: P3, r: P3) => {
  const a = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const b = [r[0] - q[0], r[1] - q[1], r[2] - q[2]];
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return dot < 0.85 * Math.hypot(a[0], a[1], a[2]) * Math.hypot(b[0], b[1], b[2]);
};

/**
 * A convex outline pulled straight from `cap` to `base`. Both list the same
 * corners, clockwise for someone looking at the cap from outside.
 */
export function drawSolid(
  g: G,
  P: Camera,
  cap: readonly P3[],
  base: readonly P3[],
  o: { skin: Skin; alpha?: number; width?: number; cap?: Paint; side?: (left: number, right: number) => Paint; fill?: number; line?: string },
) {
  const { skin, alpha = 1, width = 1.05, fill = 0, line = skin.edge } = o;
  const n = cap.length;
  const a = cap.map(P);
  const b = base.map(P);
  const next = (i: number) => (i + 1) % n;
  const up = area(a) > 0;
  const down = area(b) < 0;
  const near = a.map((_, i) => area([a[i], a[next(i)], b[next(i)], b[i]]) < 0);
  const seen: Projected[][] = [];
  const back: Projected[][] = [];
  for (let i = 0; i < n; i++) {
    const j = next(i);
    const h = (i + n - 1) % n;
    (up || near[i] ? seen : back).push([a[i], a[j]]);
    (down || near[i] ? seen : back).push([b[i], b[j]]);
    if (near[h] !== near[i]) seen.push([a[i], b[i]]);
    else if (turns(cap[h], cap[i], cap[j])) (near[i] ? seen : back).push([a[i], b[i]]);
  }
  const strokes = (list: Projected[][], color: string, w: number) => {
    g.beginPath();
    for (const [p, q] of list) {
      g.moveTo(p[0], p[1]);
      g.lineTo(q[0], q[1]);
    }
    g.strokeStyle = color;
    g.lineWidth = w;
    g.stroke();
  };
  const cover = (q: Projected[], paint?: Paint) => {
    trace(g, q, true);
    g.globalAlpha = alpha * skin.pa;
    g.fillStyle = skin.paper;
    g.fill();
    if (paint && fill > 0) {
      g.globalAlpha = alpha * fill;
      g.fillStyle = paint;
      g.fill();
    }
    g.globalAlpha = alpha;
  };

  g.globalAlpha = alpha;
  strokes(back, skin.hid, 0.75);
  // The sides that face the viewer are one strip, so no seams show between them.
  const first = near.findIndex((v, i) => v && !near[(i + n - 1) % n]);
  if (first >= 0) {
    const strip: Projected[] = [a[first]];
    const under: Projected[] = [b[first]];
    for (let i = first; near[i]; i = next(i)) {
      strip.push(a[next(i)]);
      under.unshift(b[next(i)]);
      if (next(i) === first) break;
    }
    const q = [...strip, ...under];
    const xs = q.map((p) => p[0]);
    cover(q, o.side?.(min(...xs), max(...xs)));
  }
  if (up) cover(a, o.cap);
  else if (down) cover(b, o.cap);
  strokes(seen, line, width);
  g.globalAlpha = 1;
}

/* ---------- GPU ---------- */

// A graphics card that stands on its contacts: three fans in a shroud, the
// cooler's fins behind it, a back plate, the power socket on top and the
// bracket with its ports at one end.
export const GPU = { L: 1.45, H: 0.6, D: 0.19 } as const;
const gz: number = GPU.D;
/** Where the shroud ends and where the back plate begins. */
const Z_SHROUD = 0.06;
const Z_BACK = -0.13;
const G_OUT: [number, number][] = [
  [-GPU.L, -GPU.H],
  [-GPU.L, GPU.H],
  [GPU.L - 0.16, GPU.H],
  [GPU.L, GPU.H - 0.16],
  [GPU.L, -GPU.H + 0.16],
  [GPU.L - 0.16, -GPU.H],
];
const flat = (z: number, pts: readonly (readonly [number, number])[]): P3[] => pts.map(([x, y]): P3 => [x, y, z]);
const boxXY = (x0: number, x1: number, y0: number, y1: number): [number, number][] => [
  [x0, y0],
  [x0, y1],
  [x1, y1],
  [x1, y0],
];
const line2 = (x0: number, y0: number, x1: number, y1: number, z = gz): Line => ({ pts: [[x0, y0, z], [x1, y1, z]], close: false });
const rect2 = (x0: number, x1: number, y0: number, y1: number, z = gz): Line => ({ pts: flat(z, boxXY(x0, x1, y0, y1)), close: true });
const circle2 = (cx: number, cy: number, r: number, n = 48, z = gz): Line => ({
  pts: Array.from({ length: n }, (_, i): P3 => [cx + r * cos((i / n) * TAU), cy + r * sin((i / n) * TAU), z]),
  close: true,
});
const FANS = [-0.93, 0, 0.93];
const FAN_R = 0.43;
const G_FANS = FANS.map((x) => circle2(x, 0, FAN_R, 56));
const G_HUBS = FANS.map((x) => circle2(x, 0, 0.12, 24));
const G_INNER = FANS.flatMap((x) => [circle2(x, 0, FAN_R - 0.035, 56, gz - 0.03), circle2(x, 0, 0.07, 18)]);
// The shroud closes the gaps between the fans with wedges.
const wedge = (x: number, up: 1 | -1): Line => ({
  pts: flat(gz, [
    [x - 0.23, up * 0.53],
    [x + 0.23, up * 0.53],
    [x + 0.035, up * 0.17],
    [x - 0.035, up * 0.17],
  ]),
  close: true,
});
const G_SHROUD: Line[] = [-0.465, 0.465].flatMap((x) => [wedge(x, 1), wedge(x, -1)]);
const G_SEAMS: Line[] = [
  { pts: flat(Z_SHROUD, G_OUT), close: true },
  { pts: flat(Z_BACK, G_OUT), close: true },
];
const G_FINS: Line[] = Array.from({ length: 46 }, (_, i): Line => {
  const x = -1.38 + i * 0.058;
  return { pts: [[x, GPU.H, Z_SHROUD], [x, GPU.H, Z_BACK]], close: false };
});
// Behind: the plate and the four screws around the chip; the fans show through it.
const G_BACK: Line[] = [
  rect2(-1.37, 1.3, -0.52, 0.52, -gz),
  ...[-0.27, 0.27].flatMap((x) => [-0.27, 0.27].map((y) => circle2(x, y, 0.045, 10, -gz))),
];
const G_TAB = boxXY(-0.85, 0.35, -GPU.H - 0.13, -GPU.H);
const G_FINGERS = Array.from({ length: 16 }, (_, i) => line2(-0.79 + i * 0.072, -GPU.H - 0.11, -0.79 + i * 0.072, -GPU.H - 0.01, 0.03));
const G_POWER = boxXY(0.42, 0.78, GPU.H, GPU.H + 0.07);
const G_PLATE = boxXY(-GPU.L - 0.05, -GPU.L, -GPU.H - 0.2, GPU.H + 0.1);
const px = -GPU.L - 0.05;
const port = (y0: number, y1: number, z0: number, z1: number): Line => ({
  pts: [
    [px, y0, z0],
    [px, y1, z0],
    [px, y1, z1],
    [px, y0, z1],
  ],
  close: true,
});
const G_PORTS: Line[] = [
  ...[-0.44, -0.2, 0.04, 0.28].map((y) => port(y, y + 0.17, -0.02, 0.09)),
  ...Array.from({ length: 9 }, (_, i): Line => ({ pts: [[px, -0.44 + i * 0.11, -0.16], [px, -0.44 + i * 0.11, -0.07]], close: false })),
];
const BLADES = 9;
let turned = { spin: NaN, lines: [] as Line[] };
/** The blades at one angle; the cards of the ring turn together, so they share them. */
function fanBlades(spin: number): Line[] {
  if (turned.spin === spin) return turned.lines;
  const lines = FANS.flatMap((x, k) => {
    const dir = k === 1 ? -1 : 1; // the middle one turns the other way, as on real cards
    return Array.from({ length: BLADES }, (_, n): Line => {
      const a0 = (n / BLADES) * TAU + spin * dir;
      const pts: P3[] = [];
      for (let i = 0; i <= 8; i++) {
        const r = mix(0.12, FAN_R - 0.045, i / 8);
        const a = a0 + dir * (i / 8) ** 1.25 * 0.95;
        pts.push([x + r * cos(a), r * sin(a), gz]);
      }
      return { pts, close: false };
    });
  });
  turned = { spin, lines };
  return lines;
}

export function drawGpu(
  g: G,
  cam: Camera,
  o: { skin: Skin; pos?: P3; ry?: number; alpha?: number; /** 0 to 1: how much of the front the winner's green has filled. */ fill?: number; /** Fan angle in radians. */ spin?: number; shift?: number },
) {
  const { skin, pos = [0, 0, 0], ry = 0, alpha = 1, fill = 0, spin = 0, shift = 0 } = o;
  if (alpha < 0.01) return;
  const P = placed(cam, pos, ry);
  const front = area(flat(gz, G_OUT).map(P)) > 0;
  const leftFirst = P([-GPU.L, 0, 0])[2] > P([GPU.L, 0, 0])[2];
  const plate = () => {
    drawSolid(g, P, flat(gz + 0.04, G_PLATE), flat(-gz - 0.02, G_PLATE), { skin, alpha, width: 0.95 });
    if (leftFirst) return;
    g.globalAlpha = alpha;
    wires(g, P, G_PORTS, skin.det, 0.8);
  };
  const small = (outline: [number, number][], z: number) => drawSolid(g, P, flat(z, outline), flat(-z, outline), { skin, alpha, width: 0.85 });

  small(G_TAB, 0.03);
  g.globalAlpha = alpha;
  wires(g, P, G_FINGERS, skin.det);
  if (leftFirst) plate();
  drawSolid(g, P, flat(gz, G_OUT), flat(-gz, G_OUT), { skin, alpha });
  g.globalAlpha = alpha;
  if (front && fill > 0) {
    // The green enters at the bracket and runs to the far end.
    const e = clamp(fill) * 2 * GPU.L - GPU.L;
    const part = G_OUT.map(([x, y]): [number, number] => [min(x, e), y]);
    const from = P([-GPU.L, 0, gz]);
    const to = P([GPU.L, 0, gz]);
    const paint = g.createLinearGradient(from[0], from[1], to[0], to[1]);
    [0, 0.36, 0.7, 1].forEach((v, k) => paint.addColorStop(clamp(v + (k % 3 ? sin(shift + k) * 0.07 : 0)), RAMP[k]));
    trace(g, flat(gz, part).map(P), true);
    g.fillStyle = paint;
    g.fill();
    wires(g, P, [{ pts: flat(gz, G_OUT), close: true }], skin.edge, 1.05);
  }
  // Seen from above, the fins show between the shroud and the back plate.
  if (P([0, GPU.H, 0])[2] < P([0, -GPU.H, 0])[2]) wires(g, P, G_FINS, skin.det, 0.7);
  const seam = (l: Line): Line => ({ pts: l.pts.slice(1, 4), close: false });
  wires(g, P, G_SEAMS.map(seam), skin.edge, 0.75);
  small(G_POWER, 0.08);
  g.globalAlpha = alpha;

  if (front) {
    const won = fill > 0.5;
    const det = won ? "#ffffffd0" : skin.det;
    const strong = won ? "#ffffff" : skin.edge;
    // The openings are a shade deeper than the shroud around them.
    g.globalAlpha = alpha * (won ? 0.16 : 0.07);
    g.fillStyle = won ? "#003d31" : skin.edge;
    for (const f of G_FANS) {
      trace(g, f.pts.map(P), true);
      g.fill();
    }
    g.globalAlpha = alpha;
    wires(g, P, G_SHROUD, det, 0.8);
    wires(g, P, fanBlades(spin), strong, 0.75);
    wires(g, P, G_INNER, det, 0.7);
    wires(g, P, [...G_FANS, ...G_HUBS], strong, 1);
  } else if (area(flat(-gz, G_OUT).map(P)) < 0) {
    wires(g, P, fanBlades(spin), skin.hid, 0.75);
    wires(g, P, [...G_FANS, ...G_HUBS], skin.det, 0.8);
    wires(g, P, G_BACK, skin.det, 0.75);
  }
  if (!leftFirst) plate();
  g.globalAlpha = 1;
}

/* ---------- Coins ---------- */

/** How much one coin adds to a stack, in pixels. */
export const coinStep = (s: number) => 0.125 * s * cos(0.5);

/** A stack of flat coins standing on (x, y). `s` is one unit in pixels. */
export function drawCoins(
  g: G,
  x: number,
  y: number,
  s: number,
  n: number,
  o: { skin: Skin; green?: boolean; shown?: number; lift?: (i: number) => number },
) {
  const { skin, green = false, shown = n, lift = () => 0 } = o;
  const pitch = 0.5;
  const rx = 0.64 * s;
  const ry = rx * sin(pitch);
  const step = coinStep(s);
  let side: string | CanvasGradient = skin.paper;
  if (green) {
    side = g.createLinearGradient(x - rx, 0, x + rx, 0);
    for (let i = 0; i < RAMP.length; i++) side.addColorStop(i / 3, RAMP[i]);
  }
  g.lineWidth = 0.9;
  for (let i = 0; i < n; i++) {
    const v = clamp(shown - i);
    if (v <= 0) break;
    const base = y - i * step - lift(i) * s - (1 - v) ** 2 * s * 1.1;
    const face = base - step * 0.86;
    g.globalAlpha = v;
    g.strokeStyle = green ? "#0b3a31" : skin.edge;
    g.beginPath();
    g.ellipse(x, base, rx, ry, 0, 0, PI);
    g.ellipse(x, face, rx, ry, 0, PI, 0);
    g.closePath();
    g.fillStyle = side;
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(x, face, rx, ry, 0, 0, TAU);
    g.fillStyle = green ? RAMP[3] : skin.paper;
    g.fill();
    g.stroke();
    // The inner ring only shows on a coin nothing sits on.
    if (i === n - 1 || lift(i) > 0.01 || i + 1 >= shown) {
      g.beginPath();
      g.ellipse(x, face, rx * 0.76, ry * 0.76, 0, 0, TAU);
      g.strokeStyle = green ? RAMP[0] : skin.det;
      g.stroke();
    }
  }
  g.globalAlpha = 1;
}
