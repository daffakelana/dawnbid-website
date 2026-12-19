import type { CSSProperties } from "react";

// Hero art: many bids come in from the right (high prices up top), bend down
// and meet at one point, the winning bid. One line leaves it: the job runs.
// Colours run from dawn amber to brand pink.
const N = 34;
const W = { x: 300, y: 560 }; // where the bids meet

const lines = Array.from({ length: N }, (_, i) => {
  const y0 = -30 + i * 19;
  const spread = (i - N / 2) * 2.2;
  return {
    d: `M 960 ${y0} C 700 ${y0}, 520 ${W.y + spread}, ${W.x} ${W.y}`,
    o: 0.4 + ((i * 37) % 11) / 18,
  };
});

export function HeroLines({ className = "" }: { className?: string }) {
  return (
    <svg className={`hl ${className}`} viewBox="0 0 960 720" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="hl-g" gradientUnits="userSpaceOnUse" x1="960" y1="0" x2={W.x} y2={W.y}>
          <stop offset="0" stopColor="#ffc15e" />
          <stop offset="0.5" stopColor="#ff7a59" />
          <stop offset="1" stopColor="#ff2e7e" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#hl-g)" strokeWidth="1.4">
        {lines.map((l, i) => (
          <path
            key={i}
            className="hl-line"
            d={l.d}
            pathLength={1}
            style={{ "--i": i, opacity: l.o } as CSSProperties}
          />
        ))}
      </g>
      <path className="hl-win" d={`M ${W.x} ${W.y} C 200 ${W.y}, 120 ${W.y + 40}, -20 ${W.y + 60}`} pathLength={1} />
      <circle className="hl-dot" cx={W.x} cy={W.y} r="6" />
    </svg>
  );
}
