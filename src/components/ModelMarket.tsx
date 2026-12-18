"use client";

import { useRef, useState } from "react";

// Example market data for the prototype. Prices are clearing prices per 1M tokens in USDG.
type Model = {
  id: string;
  name: string;
  family: string;
  inPrice: number;
  outPrice: number;
  change: number; // 7 day change of the clearing price, percent
  fill: number; // median minutes from funding to delivery
  jobs: number; // jobs settled in the last 24h
  seed: number;
};

const MODELS: Model[] = [
  { id: "llama-3.1-8b", name: "Llama 3.1 8B Instruct", family: "Meta", inPrice: 0.5, outPrice: 1.0, change: -6.4, fill: 212, jobs: 412, seed: 3 },
  { id: "qwen2.5-7b", name: "Qwen2.5 7B Instruct", family: "Alibaba", inPrice: 0.42, outPrice: 0.9, change: -3.1, fill: 248, jobs: 288, seed: 7 },
  { id: "mistral-small", name: "Mistral Small 24B", family: "Mistral", inPrice: 0.9, outPrice: 1.8, change: 1.8, fill: 305, jobs: 154, seed: 11 },
  { id: "llama-3.3-70b", name: "Llama 3.3 70B Instruct", family: "Meta", inPrice: 2.1, outPrice: 3.4, change: -9.7, fill: 540, jobs: 131, seed: 5 },
  { id: "qwen2.5-32b", name: "Qwen2.5 32B Instruct", family: "Alibaba", inPrice: 1.2, outPrice: 2.2, change: -1.2, fill: 386, jobs: 97, seed: 13 },
  { id: "gemma-2-9b", name: "Gemma 2 9B", family: "Google", inPrice: 0.55, outPrice: 1.05, change: 4.2, fill: 196, jobs: 76, seed: 17 },
];

const TABS = [
  { id: "popular", label: "Most jobs" },
  { id: "cheapest", label: "Cheapest" },
  { id: "fastest", label: "Fastest" },
] as const;

type TabId = (typeof TABS)[number]["id"];

function series(seed: number, trend: number) {
  let x = seed * 9301 + 49297;
  const pts: number[] = [];
  let v = 50;
  for (let i = 0; i < 28; i++) {
    x = (x * 9301 + 49297) % 233280;
    v += (x / 233280 - 0.5) * 9 + trend * 0.35;
    pts.push(v);
  }
  return pts;
}

function Spark({ seed, change }: { seed: number; change: number }) {
  const pts = series(seed, change < 0 ? -1 : 1);
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const w = 88;
  const h = 28;
  const d = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${((i / (pts.length - 1)) * w).toFixed(1)} ${(h - 2 - ((p - min) / (max - min || 1)) * (h - 4)).toFixed(1)}`)
    .join(" ");
  // Falling prices are good news for buyers, so they draw in green.
  const color = change <= 0 ? "var(--green)" : "var(--red)";
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="spark">
      <path d={`${d} L${w} ${h} L0 ${h} Z`} fill={color} opacity="0.1" />
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function fmtMin(m: number) {
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

export function ModelMarket() {
  const [tab, setTab] = useState<TabId>("popular");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const rows = [...MODELS].sort((a, b) =>
    tab === "popular" ? b.jobs - a.jobs : tab === "cheapest" ? a.inPrice - b.inPrice : a.fill - b.fill,
  );

  function onKey(e: React.KeyboardEvent, i: number) {
    let n = i;
    if (e.key === "ArrowRight") n = (i + 1) % TABS.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + TABS.length) % TABS.length;
    else return;
    e.preventDefault();
    setTab(TABS[n].id);
    refs.current[n]?.focus();
  }

  return (
    <div className="card market">
      <div className="market-head">
        <div role="tablist" aria-label="Sort models" className="seg">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              aria-controls="market-table"
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => onKey(e, i)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span className="label">Example market data</span>
      </div>
      <div className="table-wrap" id="market-table" role="tabpanel">
        <table className="table market-table">
          <caption className="sr-only">Example clearing prices per model</caption>
          <thead>
            <tr>
              <th scope="col">Model</th>
              <th scope="col" className="r">
                Input / 1M
              </th>
              <th scope="col" className="r">
                Output / 1M
              </th>
              <th scope="col" className="r">
                7d change
              </th>
              <th scope="col" className="col-spark">
                <span className="sr-only">Trend</span>
              </th>
              <th scope="col" className="r">
                Median delivery
              </th>
              <th scope="col" className="r">
                Jobs 24h
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td>
                  <span className="model">
                    <span className="model-badge" aria-hidden="true">
                      {m.family.slice(0, 1)}
                    </span>
                    <span>
                      <span className="model-name">{m.name}</span>
                      <span className="model-id mono">{m.id}</span>
                    </span>
                  </span>
                </td>
                <td className="r">
                  {m.inPrice.toFixed(2)}
                  <span className="unit">USDG</span>
                </td>
                <td className="r">
                  {m.outPrice.toFixed(2)}
                  <span className="unit">USDG</span>
                </td>
                <td className={`r ${m.change <= 0 ? "up" : "down"}`}>
                  {m.change > 0 ? "+" : ""}
                  {m.change.toFixed(1)}%
                </td>
                <td className="col-spark">
                  <Spark seed={m.seed} change={m.change} />
                </td>
                <td className="r">{fmtMin(m.fill)}</td>
                <td className="r">{m.jobs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
