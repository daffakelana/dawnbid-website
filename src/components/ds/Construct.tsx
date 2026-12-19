import type { CSSProperties } from "react";
import { MARK, MarkArt } from "@/components/Logo";

// The mark on its construction lines: the box it sits in, the clear space
// around it (x = a quarter of its height), the two circles it is drawn from
// (the horizon cut-out and the ray tips, both around the same centre) and the
// two fold lines that split it into three faces. All numbers come from MARK,
// so this redraws itself if the mark changes.
const S = 268 / MARK.w; // drawing units per mark unit
const MW = MARK.w * S;
const MH = MARK.h * S;
const X = MH / 4;
const C = { x: MARK.sun.cx * S, y: MARK.sun.cy * S };
const BEND = ((MARK.folds[0][3] + MARK.folds[1][3]) / 2) * S;
const VB = { x: -562, y: MH / 2 - 232, w: 1392, h: 464 };

const i = (n: number) => ({ "--i": n }) as CSSProperties;
const r = (n: number) => Math.round(n);

export function Construct() {
  const right = VB.x + VB.w;
  const bottom = VB.y + VB.h;
  return (
    <svg
      className="cx"
      viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="The Dawnbid mark on its construction lines, with a clear space of one quarter of its height on every side."
    >
      <g className="cx-guides">
        {[0, BEND, MH].map((y, n) => (
          <line key={`h${n}`} x1={VB.x} x2={right} y1={y} y2={y} style={i(n)} />
        ))}
        {[0, C.x, MW].map((x, n) => (
          <line key={`v${n}`} x1={x} x2={x} y1={VB.y} y2={bottom} style={i(n + 3)} />
        ))}
      </g>
      <g className="cx-circles">
        <circle cx={C.x} cy={C.y} r={MARK.sun.r * S} style={i(6)} />
        <circle cx={C.x} cy={C.y} r={C.y} style={i(7)} />
      </g>
      <rect className="cx-clear" x={-X} y={-X} width={MW + 2 * X} height={MH + 2 * X} rx="4" style={i(10)} />
      <g className="cx-x" style={i(11)}>
        <line x1={-X} x2={0} y1={MH / 2} y2={MH / 2} />
        <line x1={MW / 2 + 40} x2={MW / 2 + 40} y1={-X} y2={0} />
        <text x={-X / 2} y={MH / 2 - 8} textAnchor="middle">
          x
        </text>
        <text x={MW / 2 + 50} y={-X / 2 + 4}>
          x
        </text>
      </g>
      <g className="cx-label" style={i(12)}>
        <text x="340" y={BEND + 5}>
          fold lines
        </text>
        <text x="340" y={MH - 6}>
          horizon r {r(MARK.sun.r * S)}
        </text>
        <text x="-70" y={MH - 6} textAnchor="end">
          rays r {r(C.y)}
        </text>
      </g>
      <g transform={`scale(${S})`}>
        <MarkArt id="cx-mark-clip" />
      </g>
      <g className="cx-folds" style={i(9)}>
        {MARK.folds.map(([tx, ty, bx, by], n) => {
          // Carry the upper part of the fold on past the top edge.
          const t = (VB.y - ty * S) / ((by - ty) * S);
          return (
            <g key={n}>
              <line x1={(tx + t * (bx - tx)) * S} y1={VB.y} x2={bx * S} y2={by * S} />
              <line x1={bx * S} y1={by * S} x2={C.x} y2={C.y} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
