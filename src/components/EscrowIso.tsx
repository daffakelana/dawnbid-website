"use client";

import { useEffect, useRef, useState } from "react";

// Interactive isometric map of where escrowed USDG moves, using the whitepaper's
// worked example: budget 2.000000, Provider B wins at 1.575000, bond is 10% of the
// winning bill, settlement on 2,000,000 input and 100,000 output tokens.

type NodeId = "buyer" | "fee" | "provider" | "bond";
type Flow = { node: NodeId; dir: "in" | "out"; amount: string };
type Step = {
  key: string;
  when: string;
  title: string;
  text: string;
  held: string;
  flows: Flow[];
  values: Partial<Record<NodeId, { v: string; tone: "plus" | "minus" | "lock" | "zero" }>>;
};
type Scenario = { id: string; label: string; result: string; steps: Step[] };

const FUND: Step = {
  key: "fund",
  when: "T",
  title: "Fund",
  text: "The buyer locks the full budget in the escrow contract. The auction opens and the deadline clock starts.",
  held: "2.000000",
  flows: [{ node: "buyer", dir: "in", amount: "2.000000" }],
  values: { buyer: { v: "-2.000000", tone: "minus" } },
};

const AWARD: Step = {
  key: "award",
  when: "by T + 05:00",
  title: "Award",
  text: "Provider B wins with a max bill of 1.575000. The rest of the budget goes straight back, and the winner locks a bond of 10% of its bid.",
  held: "1.575000",
  flows: [
    { node: "buyer", dir: "out", amount: "0.425000" },
    { node: "provider", dir: "in", amount: "0.157500" },
    { node: "bond", dir: "out", amount: "0.157500" },
  ],
  values: {
    buyer: { v: "+0.425000", tone: "plus" },
    provider: { v: "-0.157500", tone: "minus" },
    bond: { v: "0.157500 locked", tone: "lock" },
  },
};

const SCENARIOS: Scenario[] = [
  {
    id: "delivered",
    label: "Delivered",
    result: "Buyer paid 1.155000 for the work and got 0.845000 back.",
    steps: [
      FUND,
      AWARD,
      {
        key: "settle",
        when: "after the 24 h challenge window",
        title: "Settle",
        text: "Usage is final: 2,000,000 input and 100,000 output tokens. The provider is paid per token, DawnBid takes 5%, the bond is released and the unused hold returns.",
        held: "0.000000",
        flows: [
          { node: "provider", dir: "out", amount: "1.257500" },
          { node: "fee", dir: "out", amount: "0.055000" },
          { node: "buyer", dir: "out", amount: "0.420000" },
          { node: "bond", dir: "in", amount: "0.157500" },
        ],
        values: {
          provider: { v: "+1.100000 +bond", tone: "plus" },
          fee: { v: "+0.055000", tone: "plus" },
          buyer: { v: "+0.420000", tone: "plus" },
          bond: { v: "released", tone: "zero" },
        },
      },
    ],
  },
  {
    id: "no-winner",
    label: "No winner",
    result: "No eligible bid, so the buyer got the full 2.000000 back.",
    steps: [
      FUND,
      {
        key: "refund",
        when: "by T + 05:00",
        title: "Refund",
        text: "No bid fit the budget and the deadline before bidding closed. Nothing is awarded and the whole budget is refunded.",
        held: "0.000000",
        flows: [{ node: "buyer", dir: "out", amount: "2.000000" }],
        values: { buyer: { v: "+2.000000", tone: "plus" } },
      },
    ],
  },
  {
    id: "abandoned",
    label: "Provider abandons",
    result: "Buyer got the 1.575000 hold back plus the 0.157500 bond.",
    steps: [
      FUND,
      AWARD,
      {
        key: "refund",
        when: "once abandonment is proven",
        title: "Refund",
        text: "The provider took the lease and stopped. With abandonment proven, the hold is refunded and the bond moves to the buyer. No fee is charged.",
        held: "0.000000",
        flows: [
          { node: "buyer", dir: "out", amount: "1.732500" },
          { node: "bond", dir: "in", amount: "0.157500" },
        ],
        values: {
          buyer: { v: "+1.575000 +bond", tone: "plus" },
          bond: { v: "to buyer", tone: "minus" },
        },
      },
    ],
  },
];

const NODES: Record<NodeId, { title: string; role: string; box: [number, number, number, number]; edge: [number, number]; core: [number, number]; label: [number, number] }> = {
  buyer: { title: "Buyer", role: "Funds the budget, gets unused USDG back", box: [-270, -30, 70, 80], edge: [-200, 5], core: [-62, 5], label: [-235, 10] },
  fee: { title: "DawnBid", role: "Earns 5% on completed work only", box: [-35, -260, 80, 70], edge: [5, -190], core: [5, -62], label: [5, -225] },
  provider: { title: "Provider", role: "Paid per token processed, posts a bond", box: [190, -30, 70, 80], edge: [190, 5], core: [72, 5], label: [225, 10] },
  bond: { title: "Bond", role: "10% of the winning bid, at stake until settlement", box: [-35, 190, 80, 70], edge: [5, 190], core: [5, 72], label: [5, 225] },
};

const C = 0.866;
const S = 0.5;
const p = (x: number, y: number, z = 0) => [(x - y) * C, (x + y) * S - z] as const;
const pts = (list: [number, number, number][]) =>
  list.map(([x, y, z]) => p(x, y, z).map((n) => n.toFixed(1)).join(",")).join(" ");

function Box({ x, y, w, d, h, className }: { x: number; y: number; w: number; d: number; h: number; className: string }) {
  return (
    <g className={className}>
      <polygon className="iso-left" points={pts([[x, y + d, h], [x + w, y + d, h], [x + w, y + d, 0], [x, y + d, 0]])} />
      <polygon className="iso-right" points={pts([[x + w, y, h], [x + w, y + d, h], [x + w, y + d, 0], [x + w, y, 0]])} />
      <polygon className="iso-top" points={pts([[x, y, h], [x + w, y, h], [x + w, y + d, h], [x, y + d, h]])} />
    </g>
  );
}

const STEP_MS = 3200;

export function EscrowIso() {
  const [sid, setSid] = useState(SCENARIOS[0].id);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState<NodeId | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const scenario = SCENARIOS.find((s) => s.id === sid)!;
  const current = scenario.steps[step];
  const last = step === scenario.steps.length - 1;

  // Start playing once the diagram scrolls into view (unless reduced motion).
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !started.current) {
        started.current = true;
        setPlaying(true);
      }
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => {
      if (last) setPlaying(false);
      else setStep((s) => s + 1);
    }, STEP_MS);
    return () => window.clearTimeout(id);
  }, [playing, step, last]);

  function pickScenario(id: string) {
    setSid(id);
    setStep(0);
    setPlaying(false);
  }

  function replay() {
    setStep(0);
    setPlaying(true);
  }

  const activeNodes = new Set(current.flows.map((f) => f.node));

  const grid: React.ReactNode[] = [];
  for (let i = -300; i <= 300; i += 40) {
    const a = p(i, -300), b = p(i, 300), c = p(-300, i), e = p(300, i);
    grid.push(<line key={`x${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className="iso-grid" />);
    grid.push(<line key={`y${i}`} x1={c[0]} y1={c[1]} x2={e[0]} y2={e[1]} className="iso-grid" />);
  }

  const center = p(5, 5, 30);

  return (
    <div className="flow" ref={rootRef}>
      <div className="flow-top">
        <div role="radiogroup" aria-label="Scenario" className="seg">
          {SCENARIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={s.id === sid}
              onClick={() => pickScenario(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-ghost flow-play"
          onClick={() => (playing ? setPlaying(false) : last ? replay() : setPlaying(true))}
        >
          {playing ? "Pause" : last ? "Replay" : "Play"}
        </button>
      </div>

      <div className="iso-wrap">
        <svg viewBox="-330 -215 660 400" className="iso" role="img" aria-labelledby="iso-title iso-desc">
          <title id="iso-title">Where escrowed USDG goes</title>
          <desc id="iso-desc">
            {`${scenario.label}, step ${step + 1} of ${scenario.steps.length}: ${current.title}. ${current.text}`}
          </desc>
          <defs>
            <radialGradient id="iso-fade" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="white" stopOpacity="1" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id="iso-mask">
              <rect x="-330" y="-215" width="660" height="400" fill="url(#iso-fade)" />
            </mask>
          </defs>
          <g mask="url(#iso-mask)">{grid}</g>

          {(Object.keys(NODES) as NodeId[]).map((id) => {
            const n = NODES[id];
            const flow = current.flows.find((f) => f.node === id);
            const [from, to] = flow?.dir === "in" ? [n.edge, n.core] : [n.core, n.edge];
            const a = p(from[0], from[1], 2);
            const b = p(to[0], to[1], 2);
            return (
              <g key={`w-${id}`}>
                <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className="iso-wire" />
                {flow && (
                  <line key={`${sid}-${step}-${id}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className="iso-flow" />
                )}
              </g>
            );
          })}

          {(Object.keys(NODES) as NodeId[]).map((id) => {
            const n = NODES[id];
            const [x, y, w, d] = n.box;
            const val = current.values[id];
            const [lx, ly] = p(n.label[0], n.label[1], 22);
            const on = activeNodes.has(id) || hover === id;
            return (
              <g
                key={id}
                className={`iso-hit ${on ? "is-on" : ""}`}
                tabIndex={0}
                role="button"
                aria-label={`${n.title}: ${n.role}${val ? `. This step: ${val.v}` : ""}`}
                onMouseEnter={() => setHover(id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(id)}
                onBlur={() => setHover(null)}
              >
                <Box x={x} y={y} w={w} d={d} h={22} className="iso-node" />
                <g transform={`translate(${lx.toFixed(1)} ${ly.toFixed(1)})`}>
                  <text className="iso-title" textAnchor="middle" y="-6">
                    {n.title}
                  </text>
                  <text className={`iso-sub ${val ? `tone-${val.tone}` : ""}`} textAnchor="middle" y="10">
                    {val ? val.v : "idle"}
                  </text>
                </g>
              </g>
            );
          })}

          <Box x={-62} y={-62} w={134} d={134} h={18} className="iso-core" />
          <Box x={-40} y={-40} w={90} d={90} h={30} className="iso-plate" />
          {[0, 1, 2].map((i) => {
            const [lx, ly] = p(-10 + i * 16, 62, 14);
            return <circle key={i} cx={lx} cy={ly} r="3" className={`iso-led ${current.flows.length ? "is-busy" : ""}`} style={{ animationDelay: `${i * 160}ms` }} />;
          })}
          <g transform={`translate(${center[0]} ${center[1] - 4})`}>
            <text className="iso-held-label" textAnchor="middle" y="-14">
              ESCROW HOLDS
            </text>
            <text className="iso-held" textAnchor="middle" y="4">
              {current.held}
            </text>
          </g>
        </svg>
      </div>

      <ol className="flow-steps">
        {scenario.steps.map((s, i) => (
          <li key={s.key}>
            <button
              type="button"
              className={`flow-step ${i === step ? "is-current" : ""} ${i < step ? "is-done" : ""}`}
              aria-current={i === step ? "step" : undefined}
              onClick={() => {
                setStep(i);
                setPlaying(false);
              }}
            >
              <span className="flow-step-n mono">{String(i + 1).padStart(2, "0")}</span>
              <span className="flow-step-title">{s.title}</span>
              <span className="flow-step-when mono">{s.when}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="flow-text" aria-live="polite">
        {hover ? (
          <>
            <strong>{NODES[hover].title}.</strong> {NODES[hover].role}.
          </>
        ) : (
          <>
            {current.text}
            {last && <span className="flow-result"> {scenario.result}</span>}
          </>
        )}
      </p>
    </div>
  );
}
