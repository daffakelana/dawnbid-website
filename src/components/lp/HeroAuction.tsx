import type { CSSProperties } from "react";
import { Reveal } from "./Reveal";

// The whitepaper's worked order (section 1) drawn as one auction: price on the
// vertical axis, "ready by" time on the horizontal one. The budget is a line,
// the deadline is a line, and the cheapest bid inside both wins. Below it,
// what the escrow does with the 2.000 USDG once B wins.

// Chart frame, in SVG user units.
const X0 = 48;
const X1 = 548;
const Y_TOP = 40;
const Y_BOT = 236;
const T0 = 1; // 01:00 UTC
const T1 = 9; // 09:00 UTC, so a late bid has room to sit past the deadline
const P0 = 1.0;
const P1 = 2.2;

const x = (h: number) => X0 + ((h - T0) / (T1 - T0)) * (X1 - X0);
const y = (p: number) => Y_BOT - ((p - P0) / (P1 - P0)) * (Y_BOT - Y_TOP);

const BUDGET = 2.0;
const DEADLINE = 7; // 07:00 UTC

const BIDS = [
  { id: "A", h: 2.25, p: 1.89, at: "02:15", note: "higher price", kind: "over" },
  { id: "B", h: 5 + 10 / 60, p: 1.575, at: "05:10", note: "wins", kind: "won" },
  { id: "C", h: 8, p: 1.26, at: "08:00", note: "too late", kind: "late" },
] as const;

const TICKS = [1, 3, 5, 7, 9];

export function HeroAuction() {
  const bx = x(DEADLINE);
  const by = y(BUDGET);

  return (
    <Reveal className="ha" threshold={0.2}>
      <div className="ha-head">
        <div>
          <p className="ha-title">Classify 10,000 headlines</p>
          <p className="ha-sub">Funded 01:00 UTC · due 07:00 · up to 2.000 USDG</p>
        </div>
        <span className="ha-state">Bidding closed</span>
      </div>

      <svg
        className="ha-svg"
        viewBox="0 0 600 272"
        role="img"
        aria-label="Three bids against a 2.000 USDG budget and a 07:00 deadline. Provider A bids 1.890 and is ready at 02:15. Provider B bids 1.575 and is ready at 05:10, and wins. Provider C bids 1.260 but is ready at 08:00, after the deadline."
      >
        {/* Where a bid can win: under the budget and before the deadline. */}
        <rect className="ha-zone" x={X0} y={by} width={bx - X0} height={Y_BOT - by} />
        <rect className="ha-late" x={bx} y={Y_TOP} width={X1 - bx} height={Y_BOT - Y_TOP} />

        <line className="ha-axis" x1={X0} y1={Y_BOT} x2={X1} y2={Y_BOT} />
        {TICKS.map((t) => (
          <text key={t} className="ha-tick" x={x(t)} y={Y_BOT + 20} textAnchor="middle">
            {`0${t}:00`}
          </text>
        ))}

        <line className="ha-budget" x1={X0} y1={by} x2={X1} y2={by} />
        <text className="ha-rule-label" x={X0 + 6} y={by - 8}>
          Your price: 2.000 USDG
        </text>

        <line className="ha-deadline" x1={bx} y1={Y_TOP - 14} x2={bx} y2={Y_BOT} />
        <text className="ha-rule-label" x={bx - 8} y={Y_TOP - 2} textAnchor="end">
          Your deadline: 07:00
        </text>

        {BIDS.map((b, i) => {
          const cx = x(b.h);
          const cy = y(b.p);
          const late = b.kind === "late";
          const won = b.kind === "won";
          return (
            <g key={b.id} className={`ha-bid is-${b.kind}`} style={{ "--i": i } as CSSProperties}>
              {won && <circle className="ha-ring" cx={cx} cy={cy} r="15" />}
              <circle className="ha-dot" cx={cx} cy={cy} r="6" />
              {late ? (
                <text className="ha-bid-label" x={cx} y={cy - 34} textAnchor="middle">
                  <tspan className="ha-bid-id">{b.id}</tspan>
                  {`  ${b.p.toFixed(3)}`}
                  <tspan x={cx} dy="16">
                    {b.note}
                  </tspan>
                </text>
              ) : (
                <text className="ha-bid-label" x={won ? cx - 22 : cx + 14} y={cy + 4} textAnchor={won ? "end" : "start"}>
                  <tspan className="ha-bid-id">{b.id}</tspan>
                  {`  ${b.p.toFixed(3)} · ${b.note}`}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="ha-escrow">
        <p className="ha-escrow-k">Escrow on Robinhood Chain</p>
        <div className="ha-bar" aria-hidden="true">
          <span className="ha-bar-held" />
          <span className="ha-bar-back" />
        </div>
        <div className="ha-legend">
          <span>
            <i className="ha-key ha-key-held" /> 1.575 held for B
          </span>
          <span>
            <i className="ha-key ha-key-back" /> 0.425 back to you
          </span>
        </div>
      </div>
    </Reveal>
  );
}
