// Sidebar icons that move once when their row is hovered or focused.
// Same drawing as icons.tsx (24 grid, 1.5px stroke, round ends, currentColor),
// split into parts so each part can move. Each motion acts out the page:
// the market line beats, + turns, the top job lifts off the stack, a coin drops
// into the wallet, the racks slide and blink, the chip powers up, the code
// brackets open. Motion lives in app.css ("Animated nav icons"): transform and
// opacity only, played once, nothing under prefers-reduced-motion.

const PARTS = {
  market: <path className="ni-beat" d="M3.5 12h4l2.5-6 4 12 2.5-6h4" />,
  newBatch: <path className="ni-turn" d="M12 5v14M5 12h14" />,
  jobs: (
    <>
      <path d="M4 16l8 4 8-4" />
      <path className="ni-lift2" d="M4 12l8 4 8-4" />
      <path className="ni-lift" d="M12 4l8 4-8 4-8-4z" />
    </>
  ),
  wallet: (
    <>
      <circle className="ni-coin" cx="12" cy="4.5" r="2" />
      <path className="ni-flap" d="M17.5 7.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2" />
      <rect x="4" y="7.5" width="16" height="12" rx="2" />
      <path className="ni-clasp" d="M15.5 13.5h1.5" />
    </>
  ),
  providers: (
    <>
      <rect className="ni-rack" x="4" y="4" width="16" height="7" rx="1.5" />
      <rect className="ni-rack2" x="4" y="13" width="16" height="7" rx="1.5" />
      <path className="ni-led" d="M8 7.5h.01" />
      <path className="ni-led2" d="M8 16.5h.01" />
    </>
  ),
  gpus: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="1.5" />
      <rect className="ni-core" x="10" y="10" width="4" height="4" rx="0.75" fill="currentColor" stroke="none" />
      <path
        className="ni-pins"
        d="M9.5 3.5V7M14.5 3.5V7M9.5 17v3.5M14.5 17v3.5M3.5 9.5H7M3.5 14.5H7M17 9.5h3.5M17 14.5h3.5"
      />
    </>
  ),
  developers: (
    <>
      <path className="ni-open-l" d="M8.5 7L3.5 12l5 5" />
      <path className="ni-open-r" d="M15.5 7l5 5-5 5" />
      <path className="ni-slash" d="M13.5 5l-3 14" />
    </>
  ),
  site: <path className="ni-out" d="M8 16L16 8M9 8h7v7" />,
} as const;

export type NavIconName = keyof typeof PARTS;

export function NavIcon({ name, size = 18 }: { name: NavIconName; size?: number }) {
  return (
    <svg
      className={`ap-ic ni ni-${name}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PARTS[name]}
    </svg>
  );
}
