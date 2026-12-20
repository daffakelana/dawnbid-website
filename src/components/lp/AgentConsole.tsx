"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Reveal } from "./Reveal";

// One job, two ways in. The MCP tool names and the /v1 paths come from the
// whitepaper (sections 12 and 13); ids and amounts follow its worked order.
const MODES = {
  mcp: {
    tab: "Agent over MCP",
    who: "You",
    ask: "Classify support-tickets.jsonl by 07:00. Keep it under 2 USDG.",
    steps: [
      { call: "upload_batch", arg: "support-tickets.jsonl", out: "10,000 rows valid" },
      { call: "compare_quotes", arg: "2.000 USDG, 6 h", out: "hold 2.000 USDG" },
      { call: "create_batch", arg: "quote q_71", out: "funded, job_71" },
      { call: "get_status", arg: "job_71", out: "B won, 1.575 USDG" },
    ],
  },
  http: {
    tab: "Script over HTTP",
    who: "Script",
    ask: "The same steps from your own code, with a bearer token.",
    steps: [
      { call: "POST /v1/files", arg: "support-tickets.jsonl", out: "file_7f2 valid" },
      { call: "POST /v1/quotes", arg: "2.000 USDG, 6 h", out: "q_71, hold 2.000" },
      { call: "POST /v1/batches", arg: "q_71, pol_support", out: "201, job_71" },
      { call: "GET /v1/batches/job_71", arg: "status", out: "B won, 1.575 USDG" },
    ],
  },
} as const;

type Mode = keyof typeof MODES;
const ORDER: Mode[] = ["mcp", "http"];

const POLICY = [
  { k: "Per job", v: "up to 5 USDG", check: true },
  { k: "In total", v: "up to 50 USDG" },
  { k: "Jobs at once", v: "3" },
  { k: "Models", v: "Llama 3.1 8B, 3.3 70B" },
  { k: "Expires", v: "in 30 days" },
];

export function AgentConsole() {
  const [mode, setMode] = useState<Mode>("mcp");
  const [switched, setSwitched] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const m = MODES[mode];

  const pick = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    setSwitched(true);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const i = (ORDER.indexOf(mode) + 1) % ORDER.length;
    pick(ORDER[i]);
    tabs.current[i]?.focus();
  };

  return (
    <Reveal className="cx" threshold={0.25}>
      <div className="cx-main">
        <div className="cx-bar">
          <div className="cx-tabs" role="tablist" aria-label="How the batch is sent" onKeyDown={onKey}>
            {ORDER.map((k, i) => (
              <button
                key={k}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`cx-tab-${k}`}
                aria-selected={mode === k}
                aria-controls="cx-panel"
                tabIndex={mode === k ? 0 : -1}
                className="cx-tab"
                onClick={() => pick(k)}
              >
                {MODES[k].tab}
              </button>
            ))}
          </div>
          <span className="cx-tag">Example</span>
        </div>

        <div id="cx-panel" role="tabpanel" aria-labelledby={`cx-tab-${mode}`} className="cx-log">
          <p className="cx-ask">
            <span className="cx-who">{m.who}</span>
            <span>{m.ask}</span>
          </p>
          <ol key={mode} className={`cx-steps${switched ? " is-swap" : ""}`}>
            {m.steps.map((s, i) => (
              <li key={s.call} style={{ "--i": i } as CSSProperties}>
                <span className="cx-call mono">{s.call}</span>
                <span className="cx-arg">{s.arg}</span>
                <span className="cx-out mono">{s.out}</span>
              </li>
            ))}
          </ol>
          <p className="cx-done">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M3.5 8.5l3 3 6-7" pathLength={1} />
            </svg>
            Every step stayed inside your policy.
          </p>
        </div>
      </div>

      <aside className="cx-pol" aria-label="Agent policy">
        <div className="cx-pol-head">
          <div>
            <p className="cx-pol-title">Agent policy</p>
            <p className="cx-pol-sub mono">support-bot</p>
          </div>
          <span className="cx-on">Active</span>
        </div>
        <dl className="cx-rows">
          {POLICY.map((p, i) => (
            <div key={p.k} className={p.check ? "is-check" : undefined} style={{ "--i": i } as CSSProperties}>
              <dt>{p.k}</dt>
              <dd>{p.v}</dd>
            </div>
          ))}
        </dl>
        <div className="cx-meter-line">
          <span>This job</span>
          <span className="num">2.00 of 5 USDG</span>
        </div>
        <div className="cx-meter" aria-hidden="true">
          <span className="cx-meter-fill" />
        </div>
        <p className="cx-never">It can&apos;t withdraw, change your payout wallet or raise its own limits.</p>
      </aside>
    </Reveal>
  );
}
