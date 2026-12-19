"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Reveal } from "./Reveal";
import { StartLink } from "./OpenApp";

const W = 520;
const H = 240;
const N = 7;
const WIN = 2;
const PLAY_MS = 2700;

const LINES = Array.from({ length: N }, (_, i) => {
  const sx = 60 + i * 50;
  const ey = 10 + i * 30;
  return `M${sx} ${H} C${sx + 0.3 * (W - sx)} ${H - 0.5 * (H - ey)} ${W - 0.45 * (W - sx)} ${ey} ${W} ${ey}`;
});

// Grey for bids far off, a hint of mint next to the winner, full mint for it.
const tone = (i: number) => (i === WIN ? "win" : Math.abs(i - WIN) === 1 ? "near" : "far");
// Bids land in turn and the winner lands last.
const order = (i: number) => (i === WIN ? N - 1 : i < WIN ? i : i - 1);

/**
 * Seven bids sweeping in to the frame's right edge. On first view (and again
 * on hover) the lines draw in, a spark runs along each one to the edge, and
 * the winner lights up last. Plays once per trigger; reduced motion and no
 * JavaScript show the end state.
 */
function BidLines({ mode }: { mode: string }) {
  return (
    <svg className={`go-lines ${mode}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <defs>
        {(["far", "near", "win"] as const).map((t) => (
          <linearGradient key={t} id={`go-g-${t}`} gradientUnits="userSpaceOnUse" x1="0" y1={H} x2={W} y2="0">
            <stop offset="0" className={`s-${t}-0`} />
            <stop offset="0.55" className={`s-${t}-1`} />
            <stop offset="1" className={`s-${t}-2`} />
          </linearGradient>
        ))}
        {/* An ellipse, flat and wide, so it fades out before the svg box clips it. */}
        <radialGradient
          id="go-g-haze"
          cx={W}
          cy={H}
          r={W * 0.55}
          gradientUnits="userSpaceOnUse"
          gradientTransform={`translate(${W} ${H}) scale(1 0.5) translate(${-W} ${-H})`}
        >
          <stop offset="0" className="s-haze-0" />
          <stop offset="1" className="s-haze-1" />
        </radialGradient>
      </defs>
      <rect className="go-haze" x="0" y="0" width={W} height={H} fill="url(#go-g-haze)" />
      {LINES.map((d, i) => (
        <path key={i} d={d} pathLength={1} className={`go-line is-${tone(i)}`} style={{ "--i": i } as CSSProperties} />
      ))}
      <path d={LINES[WIN]} pathLength={1} className="go-win" />
      {LINES.map((d, i) => (
        <path key={`c${i}`} d={d} pathLength={1} className={`go-spark is-${tone(i)}`} style={{ "--o": order(i) } as CSSProperties} />
      ))}
    </svg>
  );
}

export function StartCta() {
  const wrap = useRef<HTMLDivElement>(null);
  const startedAt = useRef(0);
  const [mode, setMode] = useState("");
  const [run, setRun] = useState(0);

  useEffect(() => {
    const el = wrap.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setMode("is-armed");
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        startedAt.current = performance.now();
        setMode("is-play");
        io.disconnect();
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const replay = () => {
    if (mode !== "is-play" || performance.now() - startedAt.current < PLAY_MS) return;
    startedAt.current = performance.now();
    setRun((r) => r + 1);
  };

  return (
    <div ref={wrap} onMouseEnter={replay}>
      <BidLines key={run} mode={mode} />
      <Reveal className="go" threshold={0.4}>
        <h2 id="start-title" className="go-title">
          Try it with our example file.
        </h2>
        <div className="go-act">
          <Link href="/app" className="lp-btn lp-btn-lg">
            Browse the market
          </Link>
          <StartLink href="/app/new?example=1" className="lp-btn lp-btn-primary lp-btn-lg">
            Start this batch
          </StartLink>
        </div>
      </Reveal>
    </div>
  );
}
