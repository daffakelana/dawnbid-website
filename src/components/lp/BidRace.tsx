"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Odometer } from "./Odometer";
import { Reveal } from "./Reveal";
import { Segmented } from "./Segmented";
import { useCycle } from "./motion";

// The auction as one rule you can see: bids sorted cheapest first, each bar is
// how long that provider needs, the line is your deadline. The first bar that
// ends before the line wins. It steps through the deadlines by itself until
// the visitor picks one.
//
// Numbers are the whitepaper's worked order (section 1): funded 01:00 UTC,
// A ready 02:15, B 05:10, C 08:00, budget 2.000 USDG.
const BUDGET = 2;
const AXIS = 8; // hours shown on the track
const WINDOWS = [1, 6, 24] as const;
type WindowH = (typeof WINDOWS)[number];
const BIDS = [
  { id: "C", price: 1.26, ready: 7, needs: "7h" },
  { id: "B", price: 1.575, ready: 4 + 10 / 60, needs: "4h 10m" },
  { id: "A", price: 1.89, ready: 1.25, needs: "1h 15m" },
];
const TICKS = [0, 2, 4, 6, 8];
const hours = (h: WindowH) => (h === 1 ? "1 hour" : `${h} hours`);

export function BidRace({ head }: { head: ReactNode }) {
  const board = useRef<HTMLDivElement>(null);
  const [w, setW] = useState<WindowH>(6);
  const [auto, setAuto] = useState(true);
  useCycle(board, 4600, () => setW(WINDOWS[(WINDOWS.indexOf(w) + 1) % WINDOWS.length]), auto);

  const winner = BIDS.find((b) => b.ready <= w);
  const at = Math.min(w / AXIS, 1);

  return (
    <>
      <div className="rc-head">
        {head}
        <Segmented
          name="race-window"
          legend="Deliver within"
          hideLegend
          options={WINDOWS}
          value={w}
          onPick={(v) => {
            setAuto(false);
            setW(v);
          }}
          label={hours}
        />
      </div>

      <Reveal className="ln-race" threshold={0.3}>
        <div ref={board} className="ln-lanes" data-early={w === 1 || undefined}>
          <ol aria-label="Bids, cheapest first">
            {BIDS.map((b, i) => {
              const kind = b === winner ? "won" : b.ready > w ? "late" : "more";
              return (
                <li key={b.id} className={`ln-lane is-${kind}`} style={{ "--i": i, "--w": b.ready / AXIS } as CSSProperties}>
                  <span className="ln-lane-bar" aria-hidden="true" />
                  <p>
                    <b className="num">{b.price.toFixed(3)}</b>
                    <span>
                      Provider {b.id}
                      <span className="sr-only">, ready in {b.needs}</span>
                    </span>
                    <em>{kind === "won" ? "Wins" : kind === "late" ? "Too late" : "Costs more"}</em>
                  </p>
                </li>
              );
            })}
          </ol>
          <div className="ln-due" data-edge={at === 1 ? "end" : at < 0.2 ? "start" : undefined} style={{ left: `${at * 100}%` }} aria-hidden="true">
            <span>{w} hour deadline</span>
          </div>
        </div>
        <div className="ln-hours" aria-hidden="true">
          {TICKS.map((h) => (
            <span key={h} style={{ left: `${(h / AXIS) * 100}%` }}>
              {h ? `${h}h` : "now"}
            </span>
          ))}
        </div>
        <div className="ln-result">
          {/* Announced only once the visitor chooses; the demo stays quiet. */}
          <p className="sr-only" aria-live={auto ? "off" : "polite"}>
            {winner
              ? `Provider ${winner.id} wins. You pay at most ${winner.price.toFixed(3)} USDG.`
              : `No one can finish in time. You get back ${BUDGET.toFixed(3)} USDG.`}
          </p>
          <p className="ln-prize-k" aria-hidden="true">
            {winner ? "You pay at most" : "You get back"}
          </p>
          <p className="ln-prize" aria-hidden="true">
            <span className="ln-prize-v num">
              <Odometer value={(winner?.price ?? BUDGET).toFixed(3)} roll />
            </span>{" "}
            USDG
          </p>
        </div>
      </Reveal>
    </>
  );
}
