"use client";

import { useRef, useState } from "react";

// Example: what the whitepaper batch (2,000,000 input + 100,000 output tokens)
// would cost in each delivery window. The 6 h column uses the whitepaper rates
// for Llama 3.1 8B (0.50 / 1.00 USDG per 1M), giving the worked 1.155000 charge.
// Other windows apply example multipliers. Prototype data, labelled as such.
const MODELS = [
  { id: "llama-3.1-8b", name: "Llama 3.1 8B", input: 0.5, output: 1.0 },
  { id: "qwen2.5-7b", name: "Qwen2.5 7B", input: 0.42, output: 0.9 },
  { id: "llama-3.3-70b", name: "Llama 3.3 70B", input: 2.1, output: 3.4 },
];

const WINDOWS = [
  { h: 1, f: 1.85 },
  { h: 6, f: 1 },
  { h: 12, f: 0.82 },
  { h: 24, f: 0.72 },
  { h: 48, f: 0.66 },
  { h: 72, f: 0.62 },
];

const IN_M = 2; // million input tokens
const OUT_M = 0.1; // million output tokens

export function WindowCompare() {
  const [mid, setMid] = useState(MODELS[0].id);
  const [pick, setPick] = useState(24);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const model = MODELS.find((m) => m.id === mid)!;

  const rows = WINDOWS.map((w) => {
    const compute = (IN_M * model.input + OUT_M * model.output) * w.f;
    return { ...w, charge: compute * 1.05 };
  });
  const max = rows[0].charge;
  const chosen = rows.find((r) => r.h === pick)!;
  const saving = Math.round((1 - chosen.charge / max) * 100);

  function onKey(e: React.KeyboardEvent, i: number) {
    let n = i;
    if (e.key === "ArrowRight") n = (i + 1) % MODELS.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + MODELS.length) % MODELS.length;
    else return;
    e.preventDefault();
    setMid(MODELS[n].id);
    refs.current[n]?.focus();
  }

  return (
    <div className="card windows">
      <div className="windows-head">
        <div role="tablist" aria-label="Model" className="seg">
          {MODELS.map((m, i) => (
            <button
              key={m.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              role="tab"
              type="button"
              aria-selected={m.id === mid}
              tabIndex={m.id === mid ? 0 : -1}
              onClick={() => setMid(m.id)}
              onKeyDown={(e) => onKey(e, i)}
            >
              {m.name}
            </button>
          ))}
        </div>
        <span className="label">Example prices</span>
      </div>
      <div className="windows-body">
        <ul className="bars" aria-label={`Charge for the example batch on ${model.name}, by delivery window`}>
          {rows.map((r) => (
            <li key={r.h}>
              <button
                type="button"
                className={`bar-row ${r.h === pick ? "is-picked" : ""}`}
                aria-pressed={r.h === pick}
                onClick={() => setPick(r.h)}
              >
                <span className="bar-h mono">{r.h}h</span>
                <span className="bar-track">
                  <span className="bar-fill" style={{ width: `${(r.charge / max) * 100}%` }} />
                </span>
                <span className="bar-v num">
                  {r.charge.toFixed(6)}
                  <span className="unit">USDG</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="windows-sum">
          <span className="label">If you can wait {pick}h</span>
          <p className="windows-big num">
            {saving > 0 ? `${saving}% less` : "Fastest, highest price"}
          </p>
          <p className="muted">
            than the 1h window for the same batch: 2,000,000 input and 100,000 output tokens,
            fee included.
          </p>
        </div>
      </div>
    </div>
  );
}
