"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Reveal } from "./Reveal";
import { Segmented } from "./Segmented";
import { Spinner } from "./Spinner";
import { useCycle } from "./motion";

// One job, two ways in. The MCP tool names and the /v1 paths come from the
// whitepaper (sections 12 and 13); ids and amounts follow its worked order.
// Try a job above the per-job limit and the policy stops it at the quote.
// It plays by itself: the request is typed, each call works for a moment and
// answers. It goes through the three budgets until the visitor picks something.
const LIMIT = 5;
const BUDGETS = [2, 4, 8] as const;
type Budget = (typeof BUDGETS)[number];
const NEXT: Record<Budget, Budget> = { 2: 8, 8: 4, 4: 2 };

const MODES = {
  mcp: {
    tab: "Agent over MCP",
    who: "You",
    ask: (b: Budget) => `Classify support-tickets.jsonl by 07:00. Keep it under ${b} USDG.`,
    steps: (b: Budget) => [
      { call: "upload_batch", out: "10,000 rows" },
      { call: "compare_quotes", out: `hold ${b}.000 USDG` },
      { call: "create_batch", out: "job_71 funded" },
      { call: "get_status", out: "B won at 1.575" },
    ],
  },
  http: {
    tab: "Script over HTTP",
    who: "Script",
    ask: () => "The same steps, from your own code.",
    steps: (b: Budget) => [
      { call: "POST /v1/files", out: "10,000 rows" },
      { call: "POST /v1/quotes", out: `hold ${b}.000 USDG` },
      { call: "POST /v1/batches", out: "job_71 funded" },
      { call: "GET /v1/batches/job_71", out: "B won at 1.575" },
    ],
  },
};

type Mode = keyof typeof MODES;
const ORDER: Mode[] = ["mcp", "http"];

const POLICY = [
  { k: "Per job", v: "up to 5 USDG", check: true },
  { k: "In total", v: "up to 50 USDG" },
  { k: "Expires", v: "in 30 days" },
];

export function AgentConsole() {
  const [mode, setMode] = useState<Mode>("mcp");
  const [auto, setAuto] = useState(true);
  const log = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const [budget, setBudget] = useState<Budget>(2);
  useCycle(log, 8200, () => setBudget(NEXT[budget]), auto);
  const m = MODES[mode];
  const over = budget > LIMIT;
  // Over the limit, the job stops at the quote and nothing after it runs. The
  // last row then stays as an empty line, so the page below does not jump.
  const steps = m.steps(budget).map((s, i) => (over && i ? { ...s, out: i === 1 ? "over your limit" : "blocked" } : s));
  const ask = [...m.ask(budget)];
  const count = over ? 3 : steps.length;

  const pick = (next: Mode) => {
    setAuto(false);
    setMode(next);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const i = (ORDER.indexOf(mode) + 1) % ORDER.length;
    pick(ORDER[i]);
    tabs.current[i]?.focus();
  };

  return (
    <Reveal className="cx ln-play" threshold={0.35}>
      <div ref={log} className="cx-main">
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
        </div>

        <div
          key={`${mode}-${budget}`}
          id="cx-panel"
          role="tabpanel"
          aria-labelledby={`cx-tab-${mode}`}
          className="cx-log"
          style={{ "--typed": `${ask.length * 18}ms`, "--n": count } as CSSProperties}
        >
          <p className="cx-ask">
            <span className="cx-who">{m.who}</span>
            <span className="sr-only">{m.ask(budget)}</span>
            <span aria-hidden="true">
              {ask.map((ch, i) => (
                <span key={i} className="cx-ch" style={{ "--c": i } as CSSProperties}>
                  {ch}
                </span>
              ))}
            </span>
          </p>
          <ol className="cx-steps">
            {steps.map((s, i) => (
              <li
                key={s.call}
                className={i >= count ? "is-off" : over && i ? "is-no" : undefined}
                style={{ "--i": i } as CSSProperties}
              >
                <span className="cx-call mono">{s.call}</span>
                <span className="cx-res">
                  <Spinner />
                  <span className="cx-out mono">{s.out}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className={`cx-done${over ? " is-no" : ""}`} aria-live={auto ? "off" : "polite"}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d={over ? "M4 4l8 8M12 4l-8 8" : "M3.5 8.5l3 3 6-7"} pathLength={1} />
            </svg>
            {over ? "Stopped. Nothing was spent." : "Within your limits."}
          </p>
        </div>
      </div>

      <aside className="cx-pol" aria-label="Agent policy">
        <p className="cx-pol-title">Agent policy</p>
        <dl className="cx-rows">
          {POLICY.map((p, i) => (
            <div key={p.k} className={p.check ? "is-check" : undefined} style={{ "--i": i } as CSSProperties}>
              <dt>{p.k}</dt>
              <dd>{p.v}</dd>
            </div>
          ))}
        </dl>
        <Segmented
          name="agent-budget"
          legend="Try a job of, in USDG"
          className="cx-try"
          options={BUDGETS}
          value={budget}
          onPick={(b) => {
            setAuto(false);
            setBudget(b);
          }}
          label={(b) => b}
        />
        <p className="cx-never">It can&apos;t withdraw funds or raise its own limits.</p>
      </aside>
    </Reveal>
  );
}
