// The objects on the plate of the opening picture, drawn in thin lines: servers,
// a vault, coins and sheets of work. Units: the plate is 5.1 wide.
import { GPU, RAMP, clamp, drawSolid, mix, placed, rounded, trace, wires, type Camera, type Line, type P3, type Skin } from "./line3d";

const { sin, cos, PI } = Math;
const TAU = PI * 2;
type G = CanvasRenderingContext2D;

const level = (y: number, pts: readonly (readonly [number, number])[]): P3[] => pts.map(([x, z]): P3 => [x, y, z]);
const circle = (r: number, n: number): [number, number][] =>
  Array.from({ length: n }, (_, i) => [r * cos((i / n) * TAU), r * sin((i / n) * TAU)]);
/** The logo greens from left to right over a side, dark to light. */
const greens = (g: G) => (left: number, right: number) => {
  const paint = g.createLinearGradient(left, 0, right, 0);
  RAMP.forEach((c, i) => paint.addColorStop(i / 3, c));
  return paint;
};

/* ---------- Plate ---------- */

export const PLATE = 5.1;
const PLATE_OUT = rounded(PLATE, PLATE, 0.32, 5);
const PLATE_IN = rounded(PLATE - 0.3, PLATE - 0.3, 0.2, 5);

export function drawGround(g: G, cam: Camera, skin: Skin) {
  drawSolid(g, cam, level(0, PLATE_OUT), level(-0.2, PLATE_OUT), { skin });
  wires(g, cam, [{ pts: level(0, PLATE_IN), close: true }], skin.hid);
}

/** Dots along a route on the plate; `k` is how far they have come. */
export function drawRoute(g: G, cam: Camera, route: readonly (readonly [number, number])[], k: number, color: string, size: number, gap: number, flow = 0) {
  if (k <= 0) return;
  const q = level(0, route).map(cam);
  const lens = q.slice(1).map((p, i) => Math.hypot(p[0] - q[i][0], p[1] - q[i][1]));
  let left = lens.reduce((a, b) => a + b, 0) * clamp(k);
  g.beginPath();
  g.moveTo(q[0][0], q[0][1]);
  for (let i = 0; i < lens.length && left > 0; i++) {
    const m = Math.min(1, left / lens[i]);
    g.lineTo(mix(q[i][0], q[i + 1][0], m), mix(q[i][1], q[i + 1][1], m));
    left -= lens[i];
  }
  g.setLineDash([0, gap]);
  g.lineDashOffset = -flow * gap;
  g.strokeStyle = color;
  g.lineWidth = size;
  g.stroke();
  g.setLineDash([]);
}

/* ---------- Server ---------- */

const UNITS = 4;
const STEP = 0.345;
const UNIT = 0.3;
export const TOWER = { X: 0.92, Z: 1.2, H: STEP * (UNITS - 1) + UNIT } as const;
/** The opening on top that a GPU slides out of; it runs along the front. */
export const SLOT = { Z: 0.55, X: 0.085 } as const;
const T_OUT = rounded(TOWER.X, TOWER.Z, 0.08);
const front = -TOWER.X / 2;
const onFront = (z0: number, z1: number, y0: number, y1: number): Line => ({
  pts: [
    [front, y0, z0],
    [front, y1, z0],
    [front, y1, z1],
    [front, y0, z1],
  ],
  close: true,
});
const T_LINES: Line[] = [
  onFront(-0.5, 0.14, 0.07, 0.23),
  ...Array.from({ length: 5 }, (_, i) => onFront(-0.47 + i * 0.122, -0.375 + i * 0.122, 0.095, 0.205)),
  ...Array.from({ length: 4 }, (_, i): Line => ({
    pts: [
      [0.16 + i * 0.065, 0.09, TOWER.Z / 2],
      [0.16 + i * 0.065, 0.21, TOWER.Z / 2],
    ],
    close: false,
  })),
];
const T_LAMP: Line = { pts: circle(0.045, 14).map(([a, b]): P3 => [front, 0.15 + a, 0.34 + b]), close: true };
const T_SLOT: Line = {
  pts: level(TOWER.H, [
    [-SLOT.X, -SLOT.Z],
    [SLOT.X, -SLOT.Z],
    [SLOT.X, SLOT.Z],
    [-SLOT.X, SLOT.Z],
  ]),
  close: true,
};

export function drawTower(
  g: G,
  cam: Camera,
  pos: P3,
  o: { skin: Skin; alpha: number; /** Units that have arrived, 0 to 4. */ built?: number; fill?: number; lamp?: number },
) {
  const { skin, alpha, built = UNITS, fill = 0, lamp = 0 } = o;
  for (let u = 0; u < UNITS; u++) {
    const v = clamp(built - u);
    if (v <= 0) return;
    const P = placed(cam, [pos[0], pos[1] + u * STEP + (1 - v) ** 2 * 0.7, pos[2]]);
    const won = clamp(fill * (UNITS + 1) - u);
    const a = alpha * v;
    drawSolid(g, P, level(UNIT, T_OUT), level(0, T_OUT), { skin, alpha: a, side: greens(g), cap: RAMP[3], fill: won });
    g.globalAlpha = a;
    wires(g, P, T_LINES, won > 0.5 ? "#ffffffc8" : skin.det);
    trace(g, T_LAMP.pts.map(P), true);
    if (won > 0.5 || lamp > 0) {
      g.globalAlpha = a * (won > 0.5 ? 1 : lamp);
      g.fillStyle = won > 0.5 ? "#ffffff" : RAMP[1];
      g.fill();
      g.globalAlpha = a;
    }
    g.strokeStyle = won > 0.5 ? "#ffffff" : skin.edge;
    g.lineWidth = 0.8;
    g.stroke();
  }
  const P = placed(cam, pos);
  g.globalAlpha = alpha * clamp(built - UNITS + 1);
  trace(g, T_SLOT.pts.map(P), true);
  g.fillStyle = skin.edge;
  g.save();
  g.globalAlpha *= 0.14;
  g.fill();
  g.restore();
  g.strokeStyle = skin.edge;
  g.lineWidth = 0.85;
  g.stroke();
  g.globalAlpha = 1;
}

/** Only what has come out of an opening at height y is drawn: everything straight above it. */
export function clipAbove(g: G, P: Camera, y: number, x: number, z: number) {
  const far = 4000;
  const l = P([-x, y, -z]);
  const m = P([-x, y, z]);
  const r = P([x, y, z]);
  const b = P([x, y, -z]);
  const right = r[0] > b[0] ? r : b;
  g.beginPath();
  g.moveTo(l[0], l[1] - far);
  g.lineTo(l[0], l[1]);
  g.lineTo(m[0], m[1]);
  g.lineTo(right[0], right[1]);
  g.lineTo(right[0], right[1] - far);
  g.closePath();
  g.clip();
}

/** Where the three servers stand: A, B and C. */
export const TOWERS: readonly P3[] = [
  [-0.5, 0, -1.95],
  [1.4, 0, -1.42],
  [1.98, 0, 0.5],
];
/** Size of a GPU inside its server; in the ring it is 1. */
export const GPU_IN = 0.37;
/** Middle of a GPU that has come out of server i, 0 (hidden) to 1 (all of it). */
export const gpuAt = (i: number, out: number): P3 => [
  TOWERS[i][0],
  TOWER.H + mix(-GPU.H - 0.12, GPU.H + 0.2, out) * GPU_IN,
  TOWERS[i][2],
];
/** A camera for something smaller than its own drawing, standing at pos. */
export const sized = (cam: Camera, pos: P3, s: number): Camera => (p) => cam([p[0] * s + pos[0], p[1] * s + pos[1], p[2] * s + pos[2]]);

/* ---------- Coins ---------- */

const COIN = 0.54;
const COIN_STEP = 0.08;
const C_OUT = circle(COIN, 40);
const C_RING = circle(COIN * 0.78, 36);
/** One tone for the edge of a coin: a run from dark to light made it look thick. */
const flatGreen = () => "#8be8c9";
/** A dollar sign: to the right and up, in the units of the plate. */
const bend = (y: number, from: number, to: number) =>
  Array.from({ length: 13 }, (_, i): [number, number] => {
    const a = ((from + ((to - from) * i) / 12) / 180) * PI;
    return [0.14 * cos(a), y + 0.115 * sin(a)];
  });
const DOLLAR: [number, number][][] = [
  [...bend(0.115, 28, 270), ...bend(-0.115, 90, -152)],
  [
    [0, 0.31],
    [0, -0.31],
  ],
];
/** Lays it flat at height y, upright for the viewer whichever way the plate is turned. */
function dollar(cam: Camera, y: number): Line[] {
  const [o, x, z] = ([[0, y, 0], [1, y, 0], [0, y, 1]] as P3[]).map((p) => cam(p)[0]);
  const a = Math.atan2(z - o, x - o);
  return DOLLAR.map((pts) => ({ pts: pts.map(([u, v]): P3 => [u * cos(a) + v * sin(a), y, u * sin(a) - v * cos(a)]), close: false }));
}

export function drawPile(g: G, cam: Camera, pos: P3, n: number, o: { skin: Skin; shown?: number; fill?: number; alpha?: number }) {
  const { skin, shown = n, fill = 0, alpha = 1 } = o;
  for (let i = 0; i < n; i++) {
    const v = clamp(shown - i);
    if (v <= 0) return;
    const P = placed(cam, [pos[0], pos[1] + i * COIN_STEP + (1 - v) ** 2 * 1.1, pos[2]]);
    const won = clamp(fill * (n + 1) - i);
    drawSolid(g, P, level(COIN_STEP, C_OUT), level(0, C_OUT), { skin, alpha: v * alpha, width: 0.8, side: flatGreen, cap: RAMP[3], fill: won, line: won > 0.5 ? RAMP[0] : skin.edge });
    if (i < n - 1 && i + 1 < shown) continue;
    g.globalAlpha = v * alpha;
    wires(g, P, [{ pts: level(COIN_STEP, C_RING), close: true }], won > 0.5 ? RAMP[0] : skin.det, 0.85);
    wires(g, P, dollar(P, COIN_STEP), won > 0.5 ? RAMP[0] : skin.edge, 1.25);
    g.globalAlpha = 1;
  }
}

/* ---------- Vault ---------- */

export const VAULT = { X: 0.86, Z: 1.22, H: 1.2 } as const;
const V_OUT = rounded(VAULT.X, VAULT.Z, 0.12);
const vx = -VAULT.X / 2;
const DOOR = { y: 0.58, z: -0.06 };
const disc = (x: number, r: number, n = 40): P3[] => circle(r, n).map(([a, b]): P3 => [x, DOOR.y - a, DOOR.z + b]);
const V_DOOR = [disc(vx - 0.07, 0.46), disc(vx, 0.46)];
const V_LINES: Line[] = [
  { pts: disc(vx - 0.07, 0.36), close: true },
  ...Array.from({ length: 8 }, (_, i): Line => {
    const a = ((i + 0.5) / 8) * TAU;
    return { pts: circle(0.022, 8).map(([p, q]): P3 => [vx - 0.07, DOOR.y + 0.41 * sin(a) + p, DOOR.z + 0.41 * cos(a) + q]), close: true };
  }),
  ...[0.24, 0.78].map((y): Line => ({
    pts: [
      [vx, y, 0.42],
      [vx, y + 0.2, 0.42],
      [vx, y + 0.2, 0.5],
      [vx, y, 0.5],
    ],
    close: true,
  })),
];
export const MOUTH = { Z: 0.42, X: 0.045 } as const;
const V_MOUTH = level(VAULT.H, [
  [-MOUTH.X, -MOUTH.Z],
  [MOUTH.X, -MOUTH.Z],
  [MOUTH.X, MOUTH.Z],
  [-MOUTH.X, MOUTH.Z],
]);

export function drawVault(g: G, cam: Camera, pos: P3, o: { skin: Skin; /** Angle of the wheel. */ turn: number; lit: number; alpha?: number }) {
  const { skin, turn, lit, alpha = 1 } = o;
  const P = placed(cam, pos);
  drawSolid(g, P, level(VAULT.H, V_OUT), level(0, V_OUT), { skin, alpha });
  drawSolid(g, P, V_DOOR[0], V_DOOR[1], { skin, alpha, width: 0.95 });
  g.globalAlpha = alpha;
  wires(g, P, V_LINES, skin.det, 0.8);
  const x = vx - 0.12;
  const spoke = (a: number, r: number): P3 => [x, DOOR.y + r * sin(a), DOOR.z + r * cos(a)];
  wires(
    g,
    P,
    [
      { pts: disc(x, 0.23), close: true },
      { pts: disc(x, 0.19), close: true },
      ...[0, 1, 2].flatMap((i): Line[] => {
        const a = turn + (i / 3) * TAU;
        return [-0.16, 0.16].map((d): Line => ({ pts: [spoke(a + d * 2, 0.07), spoke(a + d, 0.19)], close: false }));
      }),
    ],
    skin.edge,
    0.9,
  );
  trace(g, disc(x, 0.07, 18).map(P), true);
  g.fillStyle = skin.paper;
  g.fill();
  g.globalAlpha = alpha * lit;
  g.fillStyle = RAMP[1];
  g.fill();
  g.globalAlpha = alpha;
  g.strokeStyle = skin.edge;
  g.lineWidth = 0.9;
  g.stroke();
  trace(g, V_MOUTH.map(P), true);
  g.globalAlpha = alpha * 0.14;
  g.fillStyle = skin.edge;
  g.fill();
  g.globalAlpha = alpha;
  g.lineWidth = 0.85;
  g.stroke();
  g.globalAlpha = 1;
}

/** One sheet of work that drops through the mouth of the vault; `up` is how high it still is. */
export function drawSheet(g: G, cam: Camera, pos: P3, up: number, o: { skin: Skin; alpha: number }) {
  const { skin, alpha } = o;
  const TALL = 0.62;
  if (alpha <= 0 || up < -TALL) return;
  g.save();
  clipAbove(g, placed(cam, pos), VAULT.H, MOUTH.X, MOUTH.Z);
  const P = placed(cam, [pos[0], pos[1] + VAULT.H + up, pos[2]]);
  const w = 0.37;
  g.globalAlpha = alpha;
  trace(g, ([[0, 0, -w], [0, TALL, -w], [0, TALL, w], [0, 0, w]] as P3[]).map(P), true);
  g.fillStyle = skin.paper;
  g.fill();
  g.strokeStyle = skin.edge;
  g.lineWidth = 1;
  g.stroke();
  const row = (y: number, z0: number, z1: number): Line => ({ pts: [[0, y, z0], [0, y, z1]], close: false });
  const rows = [0.5, 0.39, 0.28, 0.17];
  wires(g, P, rows.map((y) => row(y, -0.27, -0.15)), RAMP[1], 1.5);
  wires(g, P, rows.map((y, i) => row(y, -0.08, i % 2 ? 0.16 : 0.27)), skin.det, 1);
  g.restore();
  g.globalAlpha = 1;
}
