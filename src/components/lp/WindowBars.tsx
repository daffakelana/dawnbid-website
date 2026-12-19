"use client";

import { useState } from "react";
import { Reveal } from "./Reveal";

// Same batch in every window: 2M input and 0.1M output tokens on Llama 3.1 8B.
// The 6h bar is the whitepaper example (1.155 USDG with the fee). The other
// windows apply example multipliers, so the page labels them as examples.
const BASE = 1.155;
const WINDOWS = [
  { h: 1, f: 1.85 },
  { h: 6, f: 1 },
  { h: 12, f: 0.82 },
  { h: 24, f: 0.72 },
  { h: 48, f: 0.66 },
  { h: 72, f: 0.62 },
];

export function WindowBars() {
  const [pick, setPick] = useState(72);
  const chosen = WINDOWS.find((w) => w.h === pick)!;
  const cost = BASE * chosen.f;
  const diff = Math.round((1 - chosen.f) * 100);

  return (
    <div className="wb">
      <div className="wb-readout" aria-live="polite">
        <p className="wb-num num">
          {cost.toFixed(3)}
          <span> USDG</span>
        </p>
        <p className="wb-cap">
          {pick}h window.{" "}
          {diff > 0
            ? `${diff}% less than the 6h price.`
            : diff < 0
              ? `${-diff}% more than the 6h price.`
              : "The whitepaper example."}
        </p>
      </div>
      <Reveal className="wb-chart" threshold={0.35}>
        <div
          className="wb-bars"
          role="radiogroup"
          aria-label="Delivery window"
          onKeyDown={(e) => {
            const i = WINDOWS.findIndex((w) => w.h === pick);
            let n = i;
            if (e.key === "ArrowRight" || e.key === "ArrowUp") n = Math.min(WINDOWS.length - 1, i + 1);
            else if (e.key === "ArrowLeft" || e.key === "ArrowDown") n = Math.max(0, i - 1);
            else return;
            e.preventDefault();
            setPick(WINDOWS[n].h);
            e.currentTarget.querySelectorAll("button")[n]?.focus();
          }}
        >
          {WINDOWS.map((w, i) => (
            <button
              key={w.h}
              type="button"
              role="radio"
              aria-checked={pick === w.h}
              tabIndex={pick === w.h ? 0 : -1}
              className="wb-bar"
              onClick={() => setPick(w.h)}
              style={{ ["--h" as string]: `${(w.f / 1.85) * 100}%`, transitionDelay: `${i * 70}ms` }}
            >
              <span className="wb-fill" aria-hidden="true" />
              <span className="wb-label">{w.h}h</span>
            </button>
          ))}
        </div>
      </Reveal>
      <p className="wb-note">Example rates. Real prices come from each auction.</p>
    </div>
  );
}
