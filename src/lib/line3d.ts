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

function trace(g: G, q: ArrayLike<Projected>, close = false) {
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

/* ---------- Graphics card ---------- */

// 2.9 units long. The corners on the fan end are cut; the ports sit on the other end.
export const CARD = { L: 1.45, W: 0.62, H: 0.2 } as const;
const { L, W, H } = CARD;
const CUT = 0.17;

type Line = { pts: P3[]; close: boolean };
const loop = (pts: P3[]): Line => ({ pts, close: true });
const open = (pts: P3[]): Line => ({ pts, close: false });

const ring = (cx: number, r: number, n = 44): P3[] =>
  Array.from({ length: n }, (_, i): P3 => [cx + r * cos((i / n) * TAU), H, r * sin((i / n) * TAU)]);
const screw = (cx: number, cz: number): P3[] =>
  Array.from({ length: 10 }, (_, i): P3 => [cx + 0.026 * cos((i / 10) * TAU), H, cz + 0.026 * sin((i / 10) * TAU)]);

const OUTLINE = [
  [-L, -W],
  [L - CUT, -W],
  [L, -W + CUT],
  [L, W - CUT],
  [L - CUT, W],
  [-L, W],
] as const;
const TOP = OUTLINE.map(([x, z]): P3 => [x, H, z]);
const BOTTOM = OUTLINE.map(([x, z]): P3 => [x, -H, z]);

// Top, bottom, then the six sides. `sign` is the screen winding when seen from outside.
const FACES: { pts: P3[]; sign: 1 | -1 }[] = [
  { pts: TOP, sign: 1 },
  { pts: BOTTOM, sign: -1 },
  ...OUTLINE.map((_, i) => {
    const j = (i + 1) % OUTLINE.length;
    return { pts: [TOP[i], TOP[j], BOTTOM[j], BOTTOM[i]], sign: -1 as const };
  }),
];
const FACE_TOP = 0;
const FACE_FRONT = 6;
const FACE_PORTS = 7;

const FANS = [-0.7, 0.77];
const TOP_LINES: Line[] = [
  loop(OUTLINE.map(([x, z]): P3 => [x - Math.sign(x) * 0.07, H, z - Math.sign(z) * 0.07])),
  ...FANS.flatMap((x) => [loop(ring(x, 0.47)), loop(ring(x, 0.43)), loop(ring(x, 0.14, 24)), loop(ring(x, 0.08, 18))]),
  ...Array.from({ length: 9 }, (_, i) =>
    open([
      [-0.12 + i * 0.038, H, -0.44],
      [-0.12 + i * 0.038, H, 0.44],
    ]),
  ),
  ...[-1.32, 1.2].flatMap((x) => [loop(screw(x, -0.48)), loop(screw(x, 0.48))]),
];

const panel = (x0: number, x1: number, y0: number, y1: number, z: number): P3[] => [
  [x0, y0, z],
  [x1, y0, z],
  [x1, y1, z],
  [x0, y1, z],
];
const FRONT_LINES: Line[] = [
  loop(panel(-1.2, -0.32, 0.085, -0.085, W)),
  loop(panel(-0.12, 0.16, H, 0.07, W)),
  ...Array.from({ length: 20 }, (_, i) =>
    open([
      [0.32 + i * 0.042, 0.1, W],
      [0.32 + i * 0.042, -0.1, W],
    ]),
  ),
];

const PX = -L - 0.045;
const PLATE: P3[] = [
  [PX, H + 0.07, -W - 0.03],
  [PX, H + 0.07, W + 0.1],
  [PX, -H - 0.12, W + 0.1],
  [PX, -H - 0.12, -W - 0.03],
];
const PLATE_BACK = PLATE.map(([, y, z]): P3 => [-L, y, z]);
const PORT_LINES: Line[] = [
  ...[-0.46, -0.18, 0.1, 0.38].map((z) =>
    loop([
      [PX, 0.1, z - 0.1],
      [PX, 0.1, z + 0.1],
      [PX, 0.02, z + 0.1],
      [PX, 0.02, z - 0.1],
    ]),
  ),
  ...Array.from({ length: 16 }, (_, i) =>
    open([
      [PX, -0.05, -0.5 + i * 0.066],
      [PX, -0.18, -0.5 + i * 0.066],
    ]),
  ),
];
const CONNECTOR = panel(-0.75, 0.55, -H, -H - 0.08, W - 0.1);

export function drawCard(
  g: G,
  cam: Camera,
  o: {
    skin: Skin;
    pos?: P3;
    ry?: number;
    alpha?: number;
    /** 0 to 1: how much of the front side the winner's green has filled. */
    fill?: number;
    /** Fan angle in radians. */
    spin?: number;
    /** Slow drift of the green along the side. */
    shift?: number;
  },
) {
  const { skin, pos = [0, 0, 0], ry = 0, alpha = 1, fill = 0, spin = 0, shift = 0 } = o;
  if (alpha < 0.01) return;
  const P = placed(cam, pos, ry);
  const quads = FACES.map((f) => f.pts.map(P));
  const near = FACES.map((f, i) => area(quads[i]) * f.sign > 0);

  const stroke = (pts: Projected[], close: boolean, color: string, width: number) => {
    trace(g, pts, close);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  };
  const paper = (pts: Projected[]) => {
    trace(g, pts, true);
    g.globalAlpha = alpha * skin.pa;
    g.fillStyle = skin.paper;
    g.fill();
    g.globalAlpha = alpha;
  };
  const lines = (list: Line[], color: string) => list.forEach((l) => stroke(l.pts.map(P), l.close, color, 0.75));
  const portPlate = () => {
    const a = PLATE.map(P);
    const b = PLATE_BACK.map(P);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const edge = [a[i], a[j], b[j], b[i]];
      paper(edge);
      stroke(edge, true, skin.edge, 0.8);
    }
    paper(a);
    lines(PORT_LINES, skin.det);
    stroke(a, true, skin.edge, 1.05);
  };

  g.globalAlpha = alpha;
  const connector = CONNECTOR.map(P);
  paper(connector);
  stroke(connector, true, skin.det, 0.8);
  quads.forEach((q, i) => near[i] || stroke(q, true, skin.hid, 0.75));
  if (!near[FACE_PORTS]) portPlate();

  quads.forEach((q, i) => {
    if (!near[i]) return;
    paper(q);
    if (i !== FACE_FRONT || fill <= 0) return;
    const middle = (k: number) => [(q[k][0] + q[3 - k][0]) / 2, (q[k][1] + q[3 - k][1]) / 2] as const;
    const from = middle(1);
    const to = middle(0);
    const paint = g.createLinearGradient(from[0], from[1], to[0], to[1]);
    [0, 0.36, 0.7, 1].forEach((s, k) => {
      const drift = k % 3 ? sin(shift + k) * 0.07 : 0;
      paint.addColorStop(clamp(s + drift), RAMP[k]);
    });
    // The green enters from the ports and runs to the fan end.
    const e = clamp(fill);
    const part = q.map((p, k): Projected => {
      if (k !== 0 && k !== 3) return p;
      const start = q[k ? 2 : 1];
      return [mix(start[0], p[0], e), mix(start[1], p[1], e), 0];
    });
    trace(g, part, true);
    g.fillStyle = paint;
    g.fill();
  });

  if (near[FACE_TOP]) {
    lines(TOP_LINES, skin.det);
    FANS.forEach((x, k) => {
      const dir = k ? -1 : 1;
      for (let b = 0; b < 9; b++) {
        const a0 = (b / 9) * TAU + spin * dir;
        const blade: Projected[] = [];
        for (let s = 0; s <= 6; s++) {
          const r = mix(0.145, 0.425, s / 6);
          const a = a0 + dir * (s / 6) ** 1.3 * 0.85;
          blade.push(P([x + r * cos(a), H, r * sin(a)]));
        }
        stroke(blade, false, skin.det, 0.8);
      }
    });
  }
  if (near[FACE_FRONT]) lines(FRONT_LINES, fill > 0.5 ? "#ffffffb0" : skin.det);
  quads.forEach((q, i) => near[i] && stroke(q, true, skin.edge, 1.05));
  if (near[FACE_PORTS]) portPlate();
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
