"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { Reveal } from "./Reveal";
import { Odometer } from "./Odometer";

// The auction as one rule you can see: bids sorted cheapest first, each bar
// is how long that provider needs, and the line is your deadline. Read down;
// the first bar that ends before the line wins. One axis only, in hours from
// now, so it matches the "Deliver within" control.
//
// Numbers are the whitepaper's worked order (section 1): funded 01:00 UTC,
// A ready 02:15, B 05:10, C 08:00, budget 2.000 USDG.

const BUDGET = 2;
const AXIS = 8; // hours shown on the track
const WINDOWS = [1, 6, 24] as const;
type WindowH = (typeof WINDOWS)[number];

const BIDS = [
  { id: "C", price: 1.26, ready: 7 },
  { id: "B", price: 1.575, ready: 4 + 10 / 60 },
  { id: "A", price: 1.89, ready: 1.25 },
];
const TICKS = [0, 2, 4, 6, 8];

function dur(h: number) {
  const m = Math.round(h * 60);
  const H = Math.floor(m / 60);
  const M = m % 60;
  return M ? `${H}h ${M}m` : `${H}h`;
}

export function AuctionRace({ head }: { head: ReactNode }) {
  const [w, setW] = useState<WindowH>(6);
  const winner = BIDS.find((b) => b.ready <= w);
  const p = Math.min(w / AXIS, 1);

  return (
    <div className="rc">
      <div className="rc-head">
        {head}
        <fieldset className="au-pick rc-pick">
          <legend>Deliver within</legend>
          {/* The selected look lives on a copy laid over the options and
              clipped to the chosen one, so the dark fill and the light text
              slide together (see .rc-seg in landing.css). */}
          <div className="au-seg rc-seg" style={{ "--n": WINDOWS.indexOf(w) } as CSSProperties}>
            {WINDOWS.map((h) => (
              <label key={h} className="au-opt">
                <input type="radio" name="rc-window" value={h} checked={w === h} onChange={() => setW(h)} />
                <span>{label(h)}</span>
              </label>
            ))}
            <div className="rc-seg-on" aria-hidden="true">
              {WINDOWS.map((h) => (
                <span key={h}>{label(h)}</span>
              ))}
            </div>
          </div>
        </fieldset>
      </div>

      <Reveal className="rc-body" threshold={0.3}>
        <div className="rc-board">
          <p className="rc-cap" aria-hidden="true">
            Bids, cheapest first
          </p>
          <ol className="rc-rows" aria-label="Bids, cheapest first">
            {BIDS.map((b, i) => {
              const late = b.ready > w;
              const won = winner?.id === b.id;
              const kind = won ? "won" : late ? "late" : "more";
              return (
                <li key={b.id} className={`rc-row is-${kind}`} style={{ "--i": i, "--w": b.ready / AXIS } as CSSProperties}>
                  <p className="rc-bid">
                    <span className="rc-id">Provider {b.id}</span>
                    <span className="rc-price num">
                      {b.price.toFixed(3)} <span className="rc-unit">USDG</span>
                    </span>
                  </p>
                  <div className="rc-track">
                    <span className="rc-bar" aria-hidden="true" />
                    <span className="rc-time">
                      <span className="sr-only">Needs </span>
                      {dur(b.ready)}
                    </span>
                  </div>
                  <p className="rc-word">{won ? "Wins" : late ? "Too late" : "Costs more"}</p>
                </li>
              );
            })}
          </ol>

          <div className="rc-axis" aria-hidden="true">
            {TICKS.map((t) => (
              <span key={t} style={{ "--t": t / AXIS } as CSSProperties}>
                {t === 0 ? "now" : `${t}h`}
              </span>
            ))}
          </div>

          <div className="rc-layer" aria-hidden="true">
            <div className={`rc-due ${p > 0.5 ? "is-left" : ""}`} style={{ transform: `translateX(calc(${p * 100}% - ${p * 2}px))` }}>
              <span className="rc-flag">{w > AXIS ? `Deadline ${w}h ›` : `Deadline ${w}h`}</span>
            </div>
          </div>
        </div>

        <div className="rc-result">
          {/* The live region stays put; only its inner line is swapped, so
              screen readers still announce the new result. */}
          <p className="rc-say" aria-live="polite">
            <span key={w} className="rc-swap">
              {winner ? (
                <>
                  <strong>Provider {winner.id} wins.</strong> It is the cheapest bid that finishes within {w} hours.{" "}
                  {(BUDGET - winner.price).toFixed(3)} of your 2.000 USDG comes back right away.
                </>
              ) : (
                <>
                  <strong>No bid finishes within 1 hour.</strong> Your 2.000 USDG comes back within five minutes.
                </>
              )}
            </span>
          </p>
          <p className="rc-big">
            <span key={winner ? "win" : "refund"} className="rc-big-k rc-swap">
              {winner ? "Winning bid" : "Refund"}
            </span>
            <span className="rc-big-v num">
              <Odometer value={winner ? winner.price.toFixed(3) : "2.000"} roll /> <span className="rc-unit">USDG</span>
            </span>
          </p>
        </div>
      </Reveal>
    </div>
  );
}

function label(h: WindowH) {
  return h === 1 ? "1 hour" : `${h} hours`;
}
