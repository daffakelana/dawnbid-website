"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { IsoArt, type IsoKind } from "./IsoArt";

// Get started: steps on the left, a tilted "New batch" app panel on the right.
// The active step highlights the matching stage in the panel. Steps advance on
// their own while the section is in view, and stop once the visitor picks one.
// The panel is an illustration with example values; the step list carries the
// information for screen readers.
const STEPS: { title: string; text: string; art: IsoKind }[] = [
  {
    title: "Sign in with your wallet",
    text: "Sign-In with Ethereum on Robinhood Chain. No password, no DawnBid account to create.",
    art: "wallet",
  },
  {
    title: "Hold USDG and a little ETH",
    text: "USDG pays for the work and sits in escrow. Network gas is paid separately in ETH.",
    art: "balances",
  },
  {
    title: "Upload a JSONL batch",
    text: "One model per file, 1 to 10,000 rows. Pick a budget and a delivery window.",
    art: "upload",
  },
  {
    title: "Fund, then track",
    text: "Your budget locks in escrow, providers bid for two minutes, and you follow the job until results land.",
    art: "escrow",
  },
];

const STAGES = ["Connect wallet", "Check balances", "Upload batch", "Fund and track"];
const WINDOWS = [1, 6, 12, 24, 48, 72];
const STEP_MS = 4200;

// Bold check for the stepper, heavier than the shared icon so it reads at 26px.
function Tick() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d="M3.5 8.4 6.6 11.4 12.5 4.8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function GetStarted({ head }: { head?: ReactNode }) {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const [visible, setVisible] = useState(false);
  const [reduce, setReduce] = useState(false);
  const [bar, setBar] = useState({ top: 0, height: 0 });
  const rootRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setReduce(true);
      setAuto(false);
    }
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The step advances when the fill on the rail finishes. Pausing the fill
  // (the section out of view) pauses the cycle at the same point.
  function next() {
    setActive((a) => (a + 1) % STEPS.length);
  }

  // The pink marker on the rail follows the active step.
  useLayoutEffect(() => {
    function measure() {
      const el = itemRefs.current[active];
      if (el) setBar({ top: el.offsetTop, height: el.offsetHeight });
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active]);

  // Clicking jumps to a step; the cycle carries on from there.
  function pick(i: number) {
    setActive(i);
    if (!reduce) setAuto(true);
  }

  const state = (i: number) => (i < active ? "is-done" : i === active ? "is-active" : "is-next");

  return (
    <div
      ref={rootRef}
      className="gs"
    >
      <div className="gs-left">
        {head}
      <ol
        className="gs-steps"
      >
        <li className="gs-rail" aria-hidden="true">
          <span
            className={`gs-rail-on ${auto ? "is-running" : ""}`}
            style={{ transform: `translateY(${bar.top}px)`, height: bar.height }}
          >
            {auto && (
              <span
                key={active}
                className="gs-rail-fill"
                style={{
                  animationDuration: `${STEP_MS}ms`,
                  animationPlayState: visible ? "running" : "paused",
                }}
                onAnimationEnd={next}
              />
            )}
          </span>
        </li>
        {STEPS.map((s, i) => (
          <li
            key={s.title}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
          >
            <button
              type="button"
              className={`gs-step ${i === active ? "is-active" : ""}`}
              aria-current={i === active ? "step" : undefined}
              onClick={() => pick(i)}
            >
              <span className="gs-step-art">
                <IsoArt kind={s.art} size={76} />
              </span>
              <span className="gs-step-copy">
                <span className="gs-step-title">
                  <span className="gs-step-n mono">{String(i + 1).padStart(2, "0")}</span>
                  {s.title}
                </span>
                <span className="gs-step-text">{s.text}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      </div>

      <div className="gs-stage" aria-hidden="true">
        <div className="gs-panel">
          <div className="gs-panel-head">
            <span className="gs-panel-title">New batch</span>
            <span className="gs-tabs">
              <span className="is-on">Batch</span>
              <span>Track</span>
              <span>Wallet</span>
            </span>
            <span className="label">Example</span>
          </div>

          <div className="gs-flow">
            {/* 1. Wallet */}
            <div className={`gs-row ${state(0)}`}>
              <span className="gs-mark">{active > 0 ? <Tick /> : "1"}</span>
              <div className="gs-body">
                <p className="gs-row-title">{STAGES[0]}</p>
                <div className="gs-box gs-inline">
                  <span className="gs-avatar" />
                  <span className="mono">0x7a3f…c19e</span>
                  <span className="gs-muted">Robinhood Chain</span>
                  <span className="chip chip-success gs-push">
                    <span className="dot" />
                    Signed in
                  </span>
                </div>
              </div>
            </div>

            {/* 2. Balances */}
            <div className={`gs-row ${state(1)}`}>
              <span className="gs-mark">{active > 1 ? <Tick /> : "2"}</span>
              <div className="gs-body">
                <p className="gs-row-title">{STAGES[1]}</p>
                <div className="gs-cells">
                  <div className="gs-box">
                    <span className="label">USDG available</span>
                    <span className="num gs-big">
                      24.500000<span className="unit">USDG</span>
                    </span>
                  </div>
                  <div className="gs-box">
                    <span className="label">Gas</span>
                    <span className="num gs-big">
                      0.0042<span className="unit">ETH</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Upload */}
            <div className={`gs-row ${state(2)}`}>
              <span className="gs-mark">{active > 2 ? <Tick /> : "3"}</span>
              <div className="gs-body">
                <p className="gs-row-title">{STAGES[2]}</p>
                <div className="gs-box gs-file">
                  <span className="gs-file-icon mono">JSONL</span>
                  <span className="gs-file-meta">
                    <span>support-tickets.jsonl</span>
                    <span className="gs-muted mono">10,000 rows · 2.1 MiB</span>
                  </span>
                  <span className="chip chip-success gs-push">
                    <span className="dot" />
                    Valid
                  </span>
                </div>
                <div className="gs-grid3">
                  <div className="gs-box">
                    <span className="label">Model</span>
                    <span>llama-3.1-8b</span>
                  </div>
                  <div className="gs-box">
                    <span className="label">Budget</span>
                    <span className="num">2.000000</span>
                  </div>
                  <div className="gs-box gs-wins">
                    <span className="label">Window</span>
                    <span className="gs-seg">
                      {WINDOWS.map((w) => (
                        <span key={w} className={w === 6 ? "is-on" : ""}>
                          {w}h
                        </span>
                      ))}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Fund */}
            <div className={`gs-row ${state(3)}`}>
              <span className="gs-mark">4</span>
              <div className="gs-body">
                <p className="gs-row-title">{STAGES[3]}</p>
                <div className="gs-fund">
                  <span className="gs-btn">Lock 2.000000 USDG in escrow</span>
                  <div className="gs-box gs-inline">
                    <span className="gs-live" />
                    <span>Bidding</span>
                    <span className="gs-muted">closes in</span>
                    <span className="mono">01:58</span>
                    <span className="gs-muted gs-push">Refund if no winner by T + 05:00</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
