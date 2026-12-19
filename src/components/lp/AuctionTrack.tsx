"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { EXAMPLE_OFFERS, judge, rank } from "@/lib/dawnbid";
import { Reveal } from "./Reveal";

// The auction in one question: how long can you wait? Three example bids from
// the whitepaper, a fixed 2.00 USDG budget, and one control for the deadline.
const BUDGET = BigInt(2_000_000);
const WINDOWS = [1, 6, 24] as const;
type WindowH = (typeof WINDOWS)[number];
const BAR_MAX = 2; // USDG at full bar width

// Rounded half up to cents: 1.575000 shows as 1.58.
const usdg = (micro: bigint) => (Math.round(Number(micro) / 1e4) / 100).toFixed(2);

function ready(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function AuctionTrack({ head }: { head: ReactNode }) {
  const [w, setW] = useState<WindowH>(6);
  const winner = rank(EXAMPLE_OFFERS, BUDGET, w)[0];

  return (
    <div className="au">
      <div className="au-side">
        {head}
        <fieldset className="au-pick">
          <legend>Deliver within</legend>
          <div className="au-seg">
            {WINDOWS.map((h) => (
              <label key={h} className="au-opt">
                <input type="radio" name="au-window" value={h} checked={w === h} onChange={() => setW(h)} />
                <span>{h === 1 ? "1 hour" : `${h} hours`}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <Reveal key={w} className="au-card" threshold={0.3}>
        <div className="au-top">
          <span className="au-title">Example auction</span>
          <span className="au-meta">Llama 3.1 8B · 2.00 USDG budget</span>
        </div>
        <table className="au-table">
          <thead>
            <tr>
              <th scope="col">Provider</th>
              <th scope="col">Ready in</th>
              <th scope="col">Bid, USDG</th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {EXAMPLE_OFFERS.map((o, i) => {
              const late = judge(o, BUDGET, w) === "too-late";
              const won = winner?.id === o.id;
              const word = won ? "Wins" : late ? "Too late" : "Higher price";
              return (
                <tr key={o.id} className={won ? "is-won" : late ? "is-late" : undefined}>
                  <td>{o.id}</td>
                  <td>{ready(o.deliveryMin)}</td>
                  <td>
                    <span className="au-bid">
                      <span
                        className="au-bar"
                        style={{ "--w": Number(o.maxBill) / 1e6 / BAR_MAX, "--i": i } as CSSProperties}
                        aria-hidden="true"
                      />
                      <span className="num">{usdg(o.maxBill)}</span>
                    </span>
                  </td>
                  <td className="au-word">{word}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="au-win" aria-live="polite">
          {winner ? (
            <>
              <span>
                Winning bid <span className="au-sub">{w === 1 ? "1-hour" : `${w}-hour`} window</span>
              </span>
              <strong className="num">{usdg(winner.maxBill)} USDG</strong>
            </>
          ) : (
            <>
              <span>
                No bid fits <span className="au-sub">nobody finishes in 1 hour</span>
              </span>
              <strong>Full refund</strong>
            </>
          )}
        </div>
        <p className="au-note">Example bids from the whitepaper. A bid is the most you can be charged.</p>
      </Reveal>
    </div>
  );
}
