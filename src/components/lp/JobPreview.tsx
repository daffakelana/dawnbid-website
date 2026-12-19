"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { sampleOutput } from "@/lib/jsonl";
import { Reveal } from "./Reveal";

// The job page from the app, built from the whitepaper's worked example.
// Tabs switch what the page shows; the dark card on the right is the live run.
const STEPS = [
  { name: "Funded", at: "T" },
  { name: "Bids close", at: "T + 2 min" },
  { name: "Awarded", at: "T + 2 min" },
  { name: "Running", at: "within 6h" },
  { name: "Usage reported", at: "" },
  { name: "Settled", at: "" },
];
const CURRENT = 3; // Running

const BIDS = [
  { p: "Provider A", id: "A", bill: "1.890000", finish: "2h 15m", state: "Higher price" },
  { p: "Provider B", id: "B", bill: "1.575000", finish: "5h 10m", state: "Won", won: true },
  { p: "Provider C", id: "C", bill: "1.260000", finish: "8h 00m", state: "Misses 6h" },
];

const ESCROW = [
  { k: "Locked when funded", v: "2.000000" },
  { k: "Held for the winning bid", v: "1.575000" },
  { k: "Released to you at award", v: "0.425000", back: true },
  { k: "Provider bond, 10% of bid", v: "0.157500" },
];

const OUTPUT_IDS = [1, 2, 3, 4].map((n) => `ticket-${String(n).padStart(5, "0")}`);

const TABS = [
  { id: "bids", label: "Bids" },
  { id: "escrow", label: "Escrow" },
  { id: "outputs", label: "Outputs" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export function JobPreview() {
  const [tab, setTab] = useState<Tab>("bids");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (e: KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + TABS.length) % TABS.length;
    setTab(TABS[n].id);
    refs.current[n]?.focus();
  };

  return (
    <Reveal className="jp" threshold={0.25} replay>
      <div className="jp-bar">
        <div className="jp-title">
          <span className="jp-file mono">support-tickets.jsonl</span>
          <span className="jp-chip">Llama 3.1 8B</span>
          <span className="jp-chip">6h window</span>
          <span className="jp-chip">10,000 rows</span>
        </div>
        <span className="jp-status">
          <span className="jp-status-dot" aria-hidden="true" />
          Running
        </span>
      </div>

      <div className="jp-track">
        <span className="jp-line" aria-hidden="true">
          <span className="jp-line-fill" style={{ ["--p" as string]: CURRENT / (STEPS.length - 1) }} />
        </span>
        <ol className="jp-steps" aria-label="Job progress">
          {STEPS.map((s, i) => (
            <li
              key={s.name}
              className={i < CURRENT ? "is-done" : i === CURRENT ? "is-now" : undefined}
              style={{ ["--i" as string]: i }}
              aria-current={i === CURRENT ? "step" : undefined}
            >
              <span className="jp-step-dot" aria-hidden="true" />
              <span className="jp-step-name">{s.name}</span>
              {s.at && <span className="jp-step-at mono">{s.at}</span>}
            </li>
          ))}
        </ol>
      </div>

      <div className="jp-main">
        <div className="jp-tabbed">
          <div className="jp-tabs" role="tablist" aria-label="Job details">
            {TABS.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                id={`jp-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls="jp-panel"
                tabIndex={tab === t.id ? 0 : -1}
                className="jp-tab"
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onKey(e, i)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div key={tab} id="jp-panel" role="tabpanel" aria-labelledby={`jp-tab-${tab}`} className="jp-panel-in">
            {tab === "bids" && (
              <table className="jp-table">
                <thead>
                  <tr>
                    <th scope="col">Provider</th>
                    <th scope="col">Max bill</th>
                    <th scope="col">Finishes in</th>
                    <th scope="col">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {BIDS.map((b) => (
                    <tr key={b.p} className={b.won ? "is-won" : undefined}>
                      <td>
                        <span className={`jp-swatch ac-p${b.id}`} aria-hidden="true" />
                        {b.p}
                      </td>
                      <td className="num">{b.bill}</td>
                      <td className="num">{b.finish}</td>
                      <td>
                        <span className="jp-result">{b.state}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === "escrow" && (
              <dl className="jp-escrow">
                {ESCROW.map((e) => (
                  <div key={e.k} className={e.back ? "is-back" : undefined}>
                    <dt>{e.k}</dt>
                    <dd className="num">{e.v} USDG</dd>
                  </div>
                ))}
              </dl>
            )}

            {tab === "outputs" && (
              <ol className="jp-outputs">
                {OUTPUT_IDS.map((id) => (
                  <li key={id}>
                    <span className="mono">{id}</span>
                    <span>{sampleOutput(id)}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        <div className="jp-live">
          <p className="jp-live-k mono">
            <span className="jp-live-dot" aria-hidden="true" />
            Running on Provider B
          </p>
          <p className="jp-live-big num">
            <span className="jp-pct" aria-hidden="true" />
            <span className="sr-only">62%</span>
          </p>
          <p className="jp-live-s">of rows done, 6,240 of 10,000</p>
          <span className="jp-run-bar" aria-hidden="true">
            <span className="jp-run-fill" />
          </span>
          <dl className="jp-live-rows mono">
            <div>
              <dt>Bid</dt>
              <dd>1.575000 USDG</dd>
            </div>
            <div>
              <dt>Finishes by</dt>
              <dd>T + 5h 12m</dd>
            </div>
            <div>
              <dt>Deadline</dt>
              <dd>T + 6h</dd>
            </div>
          </dl>
        </div>
      </div>

      <p className="jp-note">Example job from the whitepaper. The app runs the same flow with simulated transactions.</p>
    </Reveal>
  );
}
