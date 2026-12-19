"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { Reveal } from "./Reveal";

// The whitepaper's worked order (section 1) as a chart you can move: price
// up the side, "ready by" time along the bottom. The budget is one line, the
// deadline is the other, and the cheapest bid inside both wins. Change the
// deadline and the winner changes with it.

const X0 = 56;
const X1 = 1040;
const Y_TOP = 52;
const Y_BOT = 300;
const T0 = 1; // 01:00 UTC, when the batch is funded
const T1 = 9; // 09:00 UTC, the right edge
const P0 = 1.0;
const P1 = 2.2;
const x = (h: number) => X0 + ((Math.min(h, T1) - T0) / (T1 - T0)) * (X1 - X0);
const y = (p: number) => Y_BOT - ((p - P0) / (P1 - P0)) * (Y_BOT - Y_TOP);

const BUDGET = 2.0;
const WINDOWS = [1, 6, 24] as const;
type WindowH = (typeof WINDOWS)[number];

const BIDS = [
  { id: "A", ready: 2.25, at: "02:15", price: 1.89 },
  { id: "B", ready: 5 + 10 / 60, at: "05:10", price: 1.575 },
  { id: "C", ready: 8, at: "08:00", price: 1.26 },
];
const TICKS = [1, 3, 5, 7, 9];
const hh = (h: number) => `${String(h % 24).padStart(2, "0")}:00`;

export function AuctionChart({ head }: { head: ReactNode }) {
  const [w, setW] = useState<WindowH>(6);
  const due = T0 + w;
  const fits = BIDS.filter((b) => b.ready <= due && b.price <= BUDGET).sort((a, b) => a.price - b.price);
  const winner = fits[0];
  const dx = x(due);
  const by = y(BUDGET);
  const off = due > T1;

  return (
    <div className="ac">
      <div className="ac-head">
        {head}
        <fieldset className="au-pick ac-pick">
          <legend>Deliver within</legend>
          <div className="au-seg">
            {WINDOWS.map((h) => (
              <label key={h} className="au-opt">
                <input type="radio" name="ac-window" value={h} checked={w === h} onChange={() => setW(h)} />
                <span>{h === 1 ? "1 hour" : `${h} hours`}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <Reveal className="ac-stage ha" threshold={0.25}>
        <svg
          className="ac-svg"
          viewBox="0 0 1080 340"
          role="img"
          aria-label={`Three bids against a 2.000 USDG budget, funded at 01:00, due ${hh(due)}${off ? " tomorrow" : ""}. ${
            winner ? `Provider ${winner.id} wins at ${winner.price.toFixed(3)} USDG.` : "No bid fits, so the budget is refunded."
          }`}
        >
          <defs>
            <clipPath id="ac-clip">
              <rect x={X0} y={Y_TOP - 20} width={X1 - X0} height={Y_BOT - Y_TOP + 20} />
            </clipPath>
          </defs>

          <g clipPath="url(#ac-clip)">
            <rect className="ha-late ac-late" x={X0} y={Y_TOP - 20} width={X1 - X0} height={Y_BOT - Y_TOP + 20} style={{ transform: `translateX(${dx - X0}px)` }} />
            <rect className="ha-zone ac-zone" x={X0} y={by} width={X1 - X0} height={Y_BOT - by} style={{ transform: `scaleX(${(dx - X0) / (X1 - X0)})` }} />
          </g>

          <line className="ha-axis" x1={X0} y1={Y_BOT} x2={X1} y2={Y_BOT} />
          {TICKS.map((t) => (
            <text key={t} className="ha-tick" x={x(t)} y={Y_BOT + 26} textAnchor="middle">
              {hh(t)}
            </text>
          ))}
          <text className="ha-tick ac-axis-name" x={X0} y={Y_TOP - 30}>
            USDG
          </text>

          <line className="ha-budget ac-budget" x1={X0} y1={by} x2={X1} y2={by} />
          <text className="ha-rule-label" x={X0 + 8} y={by - 10}>
            Your price: 2.000 USDG
          </text>

          <g className="ac-due" style={{ transform: `translateX(${dx - X1}px)` }}>
            <line className="ha-deadline" x1={X1} y1={Y_TOP - 20} x2={X1} y2={Y_BOT} />
            <text className="ha-rule-label" x={X1 - 10} y={Y_TOP - 6} textAnchor="end">
              {off ? "Your deadline: 01:00 tomorrow ›" : `Your deadline: ${hh(due)}`}
            </text>
          </g>

          {BIDS.map((b, i) => {
            const late = b.ready > due;
            const won = winner?.id === b.id;
            const kind = won ? "won" : late ? "late" : "over";
            const cx = x(b.ready);
            const cy = y(b.price);
            const above = i === BIDS.length - 1;
            const note = won ? "wins" : late ? "too late" : "higher price";
            return (
              <g key={b.id} className={`ha-bid is-${kind}`} style={{ "--i": i } as CSSProperties}>
                <circle className="ha-ring" cx={cx} cy={cy} r="17" />
                <circle className="ha-dot" cx={cx} cy={cy} r="7" />
                {/* The last bid sits near the right edge, so its label goes above it. */}
                <text className="ha-bid-label" x={above ? cx : cx + 24} y={above ? cy - 44 : cy - 3} textAnchor={above ? "middle" : "start"}>
                  <tspan className="ha-bid-id">{b.id}</tspan>
                  {`  ${b.price.toFixed(3)} · ${b.at}`}
                  <tspan x={above ? cx : cx + 24} dy="1.3em" className="ac-note">
                    {note}
                  </tspan>
                </text>
              </g>
            );
          })}
        </svg>
      </Reveal>

      <p className="ac-result" aria-live="polite">
        {winner ? (
          <>
            <strong>
              Provider {winner.id} wins at {winner.price.toFixed(3)} USDG.
            </strong>{" "}
            {(BUDGET - winner.price).toFixed(3)} USDG goes straight back to your balance.
          </>
        ) : (
          <>
            <strong>No bid fits a 1-hour window.</strong> The full 2.000 USDG comes back within five minutes.
          </>
        )}
      </p>
    </div>
  );
}
