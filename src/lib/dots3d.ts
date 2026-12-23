// Small solids drawn as a field of upright marks, brighter where the light
// falls. Each solid is a distance function, so one can melt into the next: the
// weights say how much of each is on show. Units: the solid fits a radius of 1.

type Solid = {
  /** Distance to the surface, negative inside. y is up, +z faces the viewer. */
  d: (x: number, y: number, z: number) => number;
  /** Darker places the light would not reach: 0 to 1. */
  dim?: (x: number, y: number, z: number) => number;
  yaw: number;
  pitch: number;
};

const { sqrt, abs, min, max, sin, cos } = Math;
const len = (x: number, y: number, z: number) => sqrt(x * x + y * y + z * z);

const cup: Solid = {
  yaw: -0.55,
  pitch: 0.52,
  d(x, y, z) {
    const r = sqrt(x * x + z * z);
    const a = r - 0.52;
    const b = abs(y) - 0.42;
    const body = min(max(a, b), 0) + len(max(a, 0), max(b, 0), 0) - 0.06;
    const ring = sqrt((x - 0.72) ** 2 + (y - 0.02) ** 2) - 0.26;
    const handle = len(ring, z, 0) - 0.08;
    const hollow = max(r - 0.48, 0.26 - y);
    const saucer = max(r - 1, abs(y + 0.55) - 0.035);
    return min(max(min(body, handle), -hollow), saucer);
  },
  dim: (x, y, z) => (y < 0.3 && y > 0.2 && x * x + z * z < 0.225 ? 0.3 : 1),
};

const moon: Solid = {
  yaw: -0.35,
  pitch: 0.1,
  d(x, y, z) {
    // A bent tube, thickest across from the opening and gone at the tips.
    const r = sqrt(x * x + y * y);
    const thick = 0.17 * (1 - (x * 0.878 + y * 0.479) / (r || 1)) - 0.015;
    const crescent = len(r - 0.94 + thick, z, 0) - thick;
    const star = (abs(x - 0.34) + abs(y - 0.2) + abs(z) - 0.24) * 0.577;
    return min(crescent, star);
  },
};

const sun: Solid = {
  yaw: -0.5,
  pitch: 0.16,
  d(x, y, z) {
    // Twelve rays, 30 degrees apart: mirror the point into the first one.
    const ax = max(abs(x), abs(y));
    const ay = min(abs(x), abs(y));
    const over = ay * 0.9659 > ax * 0.2588;
    const px = over ? ax * 0.866 + ay * 0.5 : ax;
    const py = over ? ax * 0.5 - ay * 0.866 : ay;
    const ray = len(px - min(max(px, 0.68), 0.96), py, z) - 0.06;
    return min(len(x, y, z) - 0.48, ray);
  },
};

const door = (x: number, y: number) => 0.921 * abs(x) + 0.39 * y - 0.1;
const tent: Solid = {
  yaw: 0.62,
  pitch: 0.26,
  d(x, y, z) {
    const roof = 0.809 * abs(x) + 0.588 * y - 0.365;
    const canvas = max(roof, -0.55 - y, abs(z) - 0.8, -max(door(x, y), -0.2 - z));
    const pole = max(len(x, y - 0.6, 0) - 0.04, abs(z) - 0.98);
    return min(canvas, pole);
  },
  dim: (x, y, z) => (door(x, y) < 0.03 && z < 0.77 ? 0.14 : 1),
};

export const SOLIDS = [cup, moon, sun, tent];

/** From shade to light, all DawnBid greens. */
const TONES = ["#0c3a30", "#0a5a47", "#00835f", "#00b97c", "#0cdda0", "#c4f5e4"];
const EYE = 4.4;
/** Every solid fits inside a ball of this radius. */
const REACH = 1.16;
/** Marks per side of a block. */
const BLOCK = 4;

export type Pose = {
  /** One weight per solid; they add up to 1. */
  weights: number[];
  yaw: number;
  pitch: number;
};

/** Draws the solid centred on (cx, cy); `size` is its radius in CSS pixels, `cell` the space per mark. */
export function drawSolid(g: CanvasRenderingContext2D, cx: number, cy: number, size: number, cell: number, pose: Pose) {
  const on = SOLIDS.map((s, i) => ({ s, w: pose.weights[i] })).filter((o) => o.w > 0.004);
  let { yaw, pitch } = pose;
  for (const { s, w } of on) {
    yaw += s.yaw * w;
    pitch += s.pitch * w;
  }
  const cq = cos(pitch);
  const sq = sin(pitch);
  const cy2 = cos(yaw);
  const sy2 = sin(yaw);
  // The scene stands still in its own space; the eye and the light turn around it.
  const turn = (x: number, y: number, z: number) => {
    const y1 = cq * y + sq * z;
    const z1 = cq * z - sq * y;
    return [cy2 * x - sy2 * z1, y1, sy2 * x + cy2 * z1] as const;
  };
  const dist =
    on.length === 1
      ? on[0].s.d
      : (x: number, y: number, z: number) => {
          let d = 0;
          for (const { s, w } of on) d += s.d(x, y, z) * w;
          return d;
        };
  const step = on.length > 1 ? 0.7 : 0.92;
  const [ox, oy, oz] = turn(0, 0, EYE);
  // The key light from the upper left, and a weak one from the right for the far side.
  const [lx, ly, lz] = turn(-0.5, 0.72, 0.48);
  const [fx, fy, fz] = turn(0.62, 0.1, 0.78);

  /** Walks a ray from `from` until it is within `reach` of the surface; -1 if it never is. */
  const walk = (u: number, v: number, from: number, reach: number) => {
    const k = 1 / len(u, v, EYE);
    const near = EYE * EYE * k;
    const ball = REACH + reach;
    const half = ball * ball - (EYE * EYE - near * near);
    if (half <= 0) return -1;
    const far = near + sqrt(half);
    const [dx, dy, dz] = turn(u * k, v * k, -EYE * k);
    let t = max(from, near - sqrt(half));
    for (let q = 0; q < 36 && t < far; q++) {
      const d = dist(ox + dx * t, oy + dy * t, oz + dz * t);
      if (d < reach) return t;
      t += (d - reach * 0.8) * step;
    }
    return -1;
  };

  const mark = (i: number, j: number, from: number) => {
    const u = (i * cell) / size;
    const v = (-j * cell) / size;
    const t = walk(u, v, from - 0.02, 0.006);
    if (t < 0) return;
    const k = 1 / len(u, v, EYE);
    const [dx, dy, dz] = turn(u * k, v * k, -EYE * k);
    const x = ox + dx * t;
    const y = oy + dy * t;
    const z = oz + dz * t;
    const e = 0.012;
    const d0 = dist(x, y, z);
    let nx = dist(x + e, y, z) - d0;
    let ny = dist(x, y + e, z) - d0;
    let nz = dist(x, y, z + e) - d0;
    const m = 1 / (len(nx, ny, nz) || 1);
    nx *= m;
    ny *= m;
    nz *= m;
    const lit = max(0, nx * lx + ny * ly + nz * lz);
    const rim = 1 - min(1, abs(nx * dx + ny * dy + nz * dz));
    const fill = max(0, nx * fx + ny * fy + nz * fz);
    let b = 0.06 + 0.74 * lit + 0.24 * fill + 0.3 * rim * rim;
    for (const { s, w } of on) if (s.dim) b *= 1 - w + w * s.dim(x, y, z);
    b = min(1, b);
    const h = cell * (0.22 + 0.6 * b);
    paths[min(TONES.length - 1, (b * TONES.length) | 0)].rect(cx + i * cell - cell * 0.17, cy + j * cell - h / 2, cell * 0.34, h);
  };

  const paths = TONES.map(() => new Path2D());
  const n = Math.ceil((size * REACH) / cell / BLOCK) * BLOCK + 1;
  // Marks are walked in blocks: one thick ray first crosses the empty space for all of them.
  const thick = ((BLOCK * cell) / size) * 0.75;
  for (let bj = -n; bj <= n; bj += BLOCK) {
    for (let bi = -n; bi <= n; bi += BLOCK) {
      const mid = (BLOCK - 1) / 2;
      const from = walk(((bi + mid) * cell) / size, (-(bj + mid) * cell) / size, 0, thick);
      if (from < 0) continue;
      for (let j = bj; j < bj + BLOCK; j++) {
        for (let i = bi; i < bi + BLOCK; i++) mark(i, j, from);
      }
    }
  }
  paths.forEach((p, i) => {
    g.fillStyle = TONES[i];
    g.fill(p);
  });
}
