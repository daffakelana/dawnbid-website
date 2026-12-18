// Small isometric line drawings for the Get started steps. Thin outline, no
// fill, one pink detail per drawing that marks what the step is about:
//   wallet   a card slab with a signature seal on top (Sign-In with Ethereum)
//   balances two coin stacks, a tall one for USDG and a short one for gas
//   upload   a base plate with a file lifting off it, rows drawn on the file
//   escrow   a closed box with a lock on its face
export type IsoKind = "wallet" | "balances" | "upload" | "escrow";

const C = 0.866;

function p(x: number, y: number, z: number) {
  return `${((x - y) * C).toFixed(2)},${((x + y) * 0.5 - z).toFixed(2)}`;
}

function poly(points: [number, number, number][]) {
  return `M${points.map(([x, y, z]) => p(x, y, z)).join("L")}Z`;
}

function line(a: [number, number, number], b: [number, number, number]) {
  return `M${p(...a)}L${p(...b)}`;
}

// A box with its top face and the two faces turned toward the viewer.
function slab(x: number, y: number, w: number, d: number, h: number, z0 = 0) {
  const z = z0 + h;
  return [
    poly([
      [x, y, z],
      [x + w, y, z],
      [x + w, y + d, z],
      [x, y + d, z],
    ]),
    line([x + w, y, z], [x + w, y, z0]),
    line([x + w, y + d, z], [x + w, y + d, z0]),
    line([x, y + d, z], [x, y + d, z0]),
    line([x + w, y, z0], [x + w, y + d, z0]),
    line([x + w, y + d, z0], [x, y + d, z0]),
  ].join("");
}

// Circle lying flat at height z.
function ring(cx: number, cy: number, r: number, z: number, from = 0, to = Math.PI * 2) {
  const pts: string[] = [];
  const n = 28;
  for (let i = 0; i <= n; i++) {
    const a = from + ((to - from) * i) / n;
    pts.push(p(cx + r * Math.cos(a), cy + r * Math.sin(a), z));
  }
  return `M${pts.join("L")}${to - from >= Math.PI * 2 ? "Z" : ""}`;
}

// Coin stack: top ring, the two silhouette edges, and the front half of the base.
function coins(cx: number, cy: number, r: number, h: number, layers: number) {
  // Silhouette points sit where the ring meets the screen-horizontal extremes.
  const a1 = Math.PI * 0.75;
  const a2 = -Math.PI * 0.25;
  const parts = [ring(cx, cy, r, h)];
  for (const a of [a1, a2]) {
    parts.push(line([cx + r * Math.cos(a), cy + r * Math.sin(a), h], [cx + r * Math.cos(a), cy + r * Math.sin(a), 0]));
  }
  parts.push(ring(cx, cy, r, 0, a2, a1));
  for (let i = 1; i < layers; i++) parts.push(ring(cx, cy, r, (h * i) / layers, a2, a1));
  return parts.join("");
}

function Art({ kind }: { kind: IsoKind }) {
  switch (kind) {
    case "wallet":
      return (
        <>
          <path className="iso-line" d={slab(-26, -18, 52, 36, 5)} />
          <path className="iso-line" d={slab(-16, -10, 30, 20, 4, 5)} />
          <path className="iso-dash" d={line([-26, 4, 5], [-16, 4, 5])} />
          <path className="iso-accent" d={ring(-1, 0, 6, 9)} />
          <path className="iso-accent" d={`${line([-4, 0, 9], [-1, 3, 9])}${line([-1, 3, 9], [4, -3, 9])}`} />
        </>
      );
    case "balances":
      return (
        <>
          <path className="iso-dash" d={poly([[-30, -22, 0], [30, -22, 0], [30, 22, 0], [-30, 22, 0]])} />
          <path className="iso-line" d={coins(-8, 4, 12, 18, 4)} />
          <path className="iso-accent" d={ring(-8, 4, 6, 18)} />
          <path className="iso-line" d={coins(16, -10, 7, 6, 2)} />
        </>
      );
    case "upload":
      return (
        <>
          <path className="iso-line" d={slab(-28, -20, 56, 40, 4)} />
          <path className="iso-line" d={slab(-8, -14, 28, 24, 2, 18)} />
          <path
            className="iso-dash"
            d={[0, 1, 2].map((i) => line([-3, -8 + i * 6, 20], [14 - i * 5, -8 + i * 6, 20])).join("")}
          />
          <path className="iso-accent" d={`${line([-21, 12, 6], [-21, 12, 20])}${line([-21, 12, 20], [-24, 15, 17])}${line([-21, 12, 20], [-18, 9, 17])}`} />
        </>
      );
    case "escrow":
      return (
        <>
          <path className="iso-dash" d={poly([[-30, -24, 0], [30, -24, 0], [30, 24, 0], [-30, 24, 0]])} />
          <path className="iso-line" d={slab(-18, -16, 34, 32, 24)} />
          <path className="iso-line" d={`${line([16, -16, 18], [16, 16, 18])}${line([16, 16, 18], [-18, 16, 18])}`} />
          <path
            className="iso-accent"
            d={`${poly([[16, -6, 4], [16, 6, 4], [16, 6, 12], [16, -6, 12]])}M${[0, 1, 2, 3, 4, 5, 6, 7, 8]
              .map((i) => {
                const a = (Math.PI * i) / 8;
                return p(16, -3.5 + 3.5 * (1 - Math.cos(a)), 12 + 4.5 * Math.sin(a));
              })
              .join("L")}`}
          />
        </>
      );
  }
}

export function IsoArt({ kind, size = 72 }: { kind: IsoKind; size?: number }) {
  return (
    <svg
      className="iso-art"
      viewBox="-46 -38 92 70"
      width={size}
      height={(size * 70) / 92}
      aria-hidden="true"
      focusable="false"
    >
      <Art kind={kind} />
    </svg>
  );
}
