// A 5x5 dot-matrix glyph. Every lit dot runs the same CSS keyframe; the
// pattern is only a per-dot delay map, so there is no JS animation loop.
// Patterns are chosen for what they stand for on DawnBid:
//   rise     rows light bottom to top, like the sun clearing the horizon
//   scan     a column sweeps left to right, bids arriving over time
//   rings    rings leave the centre, a live heartbeat from the runner
//   bars     an equaliser of uneven columns, prices across windows
//   lock     a padlock shape that fills from the base, escrow
//   ask      a question mark drawn dot by dot, FAQ
//   sparkle  deterministic twinkle, idle GPUs waking up
//   diagonal a stripe from corner to corner, money moving through
export type GlyphPattern =
  | "rise"
  | "scan"
  | "rings"
  | "bars"
  | "lock"
  | "ask"
  | "sparkle"
  | "diagonal";

const N = 5;

const LOCK = [
  "..#..",
  ".#.#.",
  "#####",
  "##.##",
  "#####",
];

const ASK = [
  ".###.",
  "#...#",
  "..##.",
  ".....",
  "..#..",
];

const BARS = [2, 4, 3, 5, 2];

function shapeOf(rows: string[]) {
  return (x: number, y: number) => rows[y][x] === "#";
}

function plan(p: GlyphPattern, x: number, y: number, dur: number): number | null {
  switch (p) {
    case "rise":
      return ((N - 1 - y) * dur) / 7;
    case "scan":
      return (x * dur) / 7;
    case "rings":
      return (Math.max(Math.abs(x - 2), Math.abs(y - 2)) * dur) / 6;
    case "diagonal":
      return ((x + y) * dur) / 12;
    case "sparkle":
      return (((x * 7 + y * 13) % 11) / 11) * dur;
    case "bars":
      return y >= N - BARS[x] ? (x * dur) / 9 + ((N - 1 - y) * dur) / 24 : null;
    case "lock":
      return shapeOf(LOCK)(x, y) ? ((N - 1 - y) * dur) / 8 : null;
    case "ask": {
      const order = ["0,1", "1,0", "2,0", "3,0", "4,1", "3,2", "2,2", "2,4"];
      const i = order.indexOf(`${x},${y}`);
      return i >= 0 ? (i * dur) / 12 : null;
    }
  }
}

export function DotGlyph({
  pattern,
  size = 24,
  duration = 2200,
  className = "",
}: {
  pattern: GlyphPattern;
  size?: number;
  duration?: number;
  className?: string;
}) {
  const dots = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const delay = plan(pattern, x, y, duration);
      const cx = 4 + x * 8;
      const cy = 4 + y * 8;
      dots.push(<circle key={`b${x}${y}`} className="dg-bg" cx={cx} cy={cy} r={2.6} />);
      if (delay !== null) {
        dots.push(
          <circle
            key={`l${x}${y}`}
            className="dg-lit"
            cx={cx}
            cy={cy}
            r={2.6}
            style={{ animationDelay: `${Math.round(delay)}ms`, animationDuration: `${duration}ms` }}
          />,
        );
      }
    }
  }
  return (
    <svg
      className={`dg ${className}`}
      viewBox="0 0 40 40"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      {dots}
    </svg>
  );
}
