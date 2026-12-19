"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Reveal } from "./Reveal";

// Two ways a job can fail, each as a clock and an escrow ledger. Steps light up
// in order; the ledger lines land with them; the refund lands last.
type Step = { at: string; name: string; note: string; end?: boolean };
type Line = { k: string; v: string; tone?: "back" | "lock" };

const CASES: {
  id: string;
  label: string;
  steps: Step[];
  lines: Line[];
  back: string;
  backNote: string;
}[] = [
  {
    id: "none",
    label: "Nobody bids",
    steps: [
      { at: "T", name: "You fund", note: "2.000000 USDG locked" },
      { at: "T + 2 min", name: "Bidding closes", note: "No bid fits budget and deadline" },
      { at: "T + 5 min", name: "Full refund", note: "Sent back to your wallet", end: true },
    ],
    lines: [
      { k: "Locked when funded", v: "2.000000", tone: "lock" },
      { k: "Bids that fit", v: "0" },
      { k: "Refunded", v: "2.000000", tone: "back" },
    ],
    back: "2.000000",
    backNote: "The whole budget, within five minutes",
  },
  {
    id: "quiet",
    label: "Winner goes quiet",
    steps: [
      { at: "T + 2 min", name: "Provider B wins", note: "Bond of 0.157500 locked" },
      { at: "D", name: "Deadline passes", note: "No usage report yet" },
      { at: "D + 1 h", name: "Refund", note: "Plus their bond if they walked away", end: true },
    ],
    lines: [
      { k: "Already back at award", v: "0.425000", tone: "back" },
      { k: "Held for Provider B", v: "1.575000", tone: "lock" },
      { k: "Refunded at D + 1 h", v: "1.575000", tone: "back" },
    ],
    back: "2.000000",
    backNote: "0.425000 at award, 1.575000 at D + 1 h",
  },
];

export function RefundSim() {
  const [i, setI] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const c = CASES[i];

  const onKey = (e: KeyboardEvent, n: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = (n + d + CASES.length) % CASES.length;
    setI(next);
    refs.current[next]?.focus();
  };

  return (
    <div className="rf">
      <div className="rf-tabs" role="tablist" aria-label="Refund cases">
        {CASES.map((x, n) => (
          <button
            key={x.id}
            ref={(el) => {
              refs.current[n] = el;
            }}
            id={`rf-tab-${x.id}`}
            type="button"
            role="tab"
            aria-selected={i === n}
            aria-controls="rf-panel"
            tabIndex={i === n ? 0 : -1}
            className="rf-tab"
            onClick={() => setI(n)}
            onKeyDown={(e) => onKey(e, n)}
          >
            {x.label}
          </button>
        ))}
      </div>

      <Reveal key={c.id} className="rf-panel" threshold={0.35} replay>
        <div id="rf-panel" role="tabpanel" aria-labelledby={`rf-tab-${c.id}`} className="rf-grid">
          <ol className="rf-steps">
            {c.steps.map((s, n) => (
              <li key={s.name} className={s.end ? "is-end" : undefined} style={{ "--i": n } as CSSProperties}>
                <span className="rf-node" aria-hidden="true" />
                <span className="rf-at mono">{s.at}</span>
                <span className="rf-name">{s.name}</span>
                <span className="rf-note">{s.note}</span>
              </li>
            ))}
          </ol>

          <div className="rf-escrow">
            <p className="rf-k mono">Escrow, in USDG</p>
            <dl className="rf-lines">
              {c.lines.map((l, n) => (
                <div key={l.k} className={l.tone ? `is-${l.tone}` : undefined} style={{ "--i": n } as CSSProperties}>
                  <dt>{l.k}</dt>
                  <dd className="num">{l.v}</dd>
                </div>
              ))}
            </dl>
            <div className="rf-back">
              <span className="rf-back-k">Back to you</span>
              <span className="rf-back-v num">{c.back}</span>
              <span className="rf-back-s">{c.backNote}</span>
            </div>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
