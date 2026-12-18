"use client";

import { useEffect, useState } from "react";
import { formatUsdg } from "@/lib/dawnbid";

// The slogan as one live strip: your price, your deadline, and bids competing
// under both. Scripted example bids replayed in a loop, not network data.
const SCRIPT = [
  { who: "provider-a", bill: BigInt(1_890_000), finish: 135 },
  { who: "gpu.north-7", bill: BigInt(1_720_000), finish: 280 },
  { who: "provider-b", bill: BigInt(1_575_000), finish: 310 },
  { who: "provider-c", bill: BigInt(1_260_000), finish: 480 },
];

const BUDGET = BigInt(2_000_000);
const DEADLINE = 360; // minutes, 6 h window
const SPAN = 480; // the track shows T to T + 8 h
const STEP_MS = 1500;

function hm(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

export function HeroLive() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStep(SCRIPT.length);
      return;
    }
    const id = window.setInterval(() => {
      setStep((s) => (s >= SCRIPT.length + 2 ? 0 : s + 1));
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, []);

  const shown = SCRIPT.slice(0, Math.min(step, SCRIPT.length));
  const eligible = shown.filter((b) => b.finish <= DEADLINE && b.bill <= BUDGET);
  const best = eligible.reduce<(typeof SCRIPT)[number] | null>((a, b) => (!a || b.bill < a.bill ? b : a), null);
  const lastBid = shown[shown.length - 1];
  const closed = step > SCRIPT.length;

  let sub = "Waiting for bids";
  if (lastBid && lastBid.finish > DEADLINE) sub = `${lastBid.who} is cheaper but late, rejected`;
  else if (best) sub = `${best.who}, done by T + ${hm(best.finish)}`;
  if (closed && best) sub = `${best.who} wins. Saves ${formatUsdg(BUDGET - best.bill)}`;

  return (
    <div className="strip card" aria-label="Example auction, replayed in a loop">
      <div className="strip-cells">
        <div className="strip-cell">
          <span className="label">Your price</span>
          <span className="strip-value">
            {formatUsdg(BUDGET)}
            <span className="unit">USDG</span>
          </span>
          <span className="strip-sub">Locked in escrow at T</span>
        </div>
        <div className="strip-cell">
          <span className="label">Your deadline</span>
          <span className="strip-value">6 h</span>
          <span className="strip-sub">Results by T + 06:00</span>
        </div>
        <div className="strip-cell strip-best">
          <span className="label">
            <span className={`pulse ${closed ? "is-off" : ""}`} aria-hidden="true" />
            {closed ? "Winning bid" : "Best bid so far"}
          </span>
          <span className="strip-value" aria-live="polite">
            {best ? formatUsdg(best.bill) : "--"}
            <span className="unit">USDG</span>
          </span>
          <span className="strip-sub">{sub}</span>
        </div>
      </div>
      <div className="strip-track">
        <div className="strip-line" aria-hidden="true">
          <span className="strip-deadline" style={{ left: `${(DEADLINE / SPAN) * 100}%` }} />
          {shown.map((b) => (
            <span
              key={b.who}
              className={`strip-bid ${b.finish > DEADLINE ? "is-late" : best?.who === b.who ? "is-best" : ""}`}
              style={{ left: `${(b.finish / SPAN) * 100}%` }}
              title={`${b.who}: ${formatUsdg(b.bill)} USDG, finishes T + ${hm(b.finish)}`}
            />
          ))}
        </div>
        <div className="strip-axis">
          <span>T, funded</span>
          <span className="strip-axis-d" style={{ left: `${(DEADLINE / SPAN) * 100}%` }}>
            D = T + 06:00
          </span>
          <span>T + 08:00</span>
        </div>
      </div>
    </div>
  );
}
