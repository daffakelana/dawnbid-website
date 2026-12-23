"use client";

import "@/app/landing-rates.css";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { WindowH } from "@/lib/dawnbid";
import { clamp } from "@/lib/line3d";
import { WINDOW_FACTOR, getModel } from "@/lib/models";
import { isOff, thread } from "./handover";
import { isPaused, startStage, useCycle, useReducedMotion } from "./motion";

// What the same tokens cost at four deadlines, on one rule that runs across a
// black section: the price above it, the deadline below it. A run of green
// ticks carries the choice from one deadline to the next; the old price shrinks
// as it leaves and the new one grows once it has arrived. From the last
// deadline it runs off on the right and comes back in on the left.
const STOPS: WindowH[] = [1, 6, 24, 72];
const N = STOPS.length;

const MODEL = getModel("llama-3.1-8b")!;
const COLS = STOPS.map((h) => ({
  h,
  rate: ((MODEL.rateOut * WINDOW_FACTOR[h]) / 1_000_000).toFixed(2),
  less: Math.round((1 - WINDOW_FACTOR[h] / WINDOW_FACTOR[STOPS[0]]) * 100),
}));

/** Pace of a change: the visitor's own choice answers at once, the demo takes its time (--pace in landing-rates.css). */
const PACE = { auto: 1, own: 0.5 };
const RUN = 1; // seconds from one deadline to the next
const LAG = 0.17; // the end of the run follows its front

const slowing = (v: number) => 1 - (1 - clamp(v)) ** 2;

/** Half the height of a tick; Thread stands the coins of the escrow on edge at this size. */
export const TICK = 6;
const LIT = "#0cdda0";

/** One tick. `level` is how green it is, `mast` how far its thin line stands out above it. */
export function drawTick(g: CanvasRenderingContext2D, x: number, y: number, i: number, level: number, mast: number, alpha = 1) {
  if (level < 1) {
    g.globalAlpha = alpha * (1 - level) * (0.34 + 0.16 * Math.sin(i * 0.9));
    g.fillStyle = "#ffffff";
    g.fillRect(x - 0.5, y - TICK, 1, TICK * 2);
  }
  if (level <= 0) return;
  g.fillStyle = LIT;
  g.globalAlpha = alpha * level;
  g.fillRect(x - 2, y - TICK, 4, TICK * 2);
  if (mast <= 0) return;
  g.globalAlpha = alpha * level * 0.7;
  g.fillRect(x - 0.5, y - TICK - 16 * mast, 1, 16 * mast);
}

/** A small dial that marks the label as a time; its hand stands at the hour. */
function Dial({ h }: { h: number }) {
  const a = ((h % 12) / 12) * Math.PI * 2;
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.4" />
      <path d={`M8 8l${(3.6 * Math.sin(a)).toFixed(2)} ${(-3.6 * Math.cos(a)).toFixed(2)}`} />
    </svg>
  );
}

export function RateHours({ head }: { head: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const paint = useRef<() => void>(() => {});
  /** The run in ticks: where it is, where it goes and when it left (seconds of the stage; -1 is now). */
  const run = useRef({ n: 1, wrap: false, from: 0, head: 0, at: -1, pace: 1, going: false });
  const [n, setN] = useState(1);
  const [auto, setAuto] = useState(true);
  const calm = useReducedMotion();

  const show = (next: number, own: boolean) => {
    const r = run.current;
    const still = calm || isPaused();
    Object.assign(r, { n: next, wrap: !own && next === 0, from: r.head, at: -1, pace: own ? PACE.own : PACE.auto, going: !still });
    setN(next);
    if (still) paint.current();
  };
  // The choice waits while Thread is bringing the rule, or it would change unseen.
  useCycle(root, 3800, () => isOff("rates") || show((n + 1) % N, false), auto);

  useEffect(() => {
    const el = root.current;
    if (!el || !canvas.current) return;
    const cols = [...el.querySelectorAll<HTMLElement>(".rs-col")];
    let size = 0;
    const stage = startStage(
      canvas.current,
      ({ g, w, h, t }) => {
        const r = run.current;
        if (size !== w) {
          // A whole number of ticks between two deadlines, so each stands on one.
          size = w;
          const c = g.canvas.getBoundingClientRect();
          const x = cols.map((col) => {
            const b = col.getBoundingClientRect();
            return b.left - c.left + b.width / 2;
          });
          const gap = x[1] - x[0];
          const per = Math.max(4, Math.round(gap / (w < 700 ? 12 : 14)));
          const step = gap / per;
          const before = Math.floor(x[0] / step);
          const count = before + Math.floor((w - x[0]) / step) + 1;
          thread.rail = { x0: x[0] - before * step, step, count, stops: x.map((_, i) => before + i * per), lit: 0, y: h - TICK - 1 };
          r.going = false;
        }
        const rail = thread.rail!;
        const stop = rail.stops[r.n];
        let head = stop;
        let tail = stop;
        let glow = 1;
        if (r.going) {
          if (r.at < 0) r.at = t;
          const goal = stop + (r.wrap ? rail.count : 0);
          const v = (t - r.at) / r.pace;
          head = r.from + (goal - r.from) * slowing(v / RUN);
          tail = r.from + (goal - r.from) * slowing((v - LAG) / (RUN - LAG));
          // It lands softly and lights up again as the price comes in.
          glow = 1 - 0.6 * Math.exp(-(((v - RUN) / 0.09) ** 2));
          if (v > RUN + 0.4) r.going = false;
          r.head = head % rail.count;
        } else r.head = stop;
        rail.lit = r.n;
        const [low, high] = head < tail ? [head, tail] : [tail, head];
        const long = high - low > 0.5;
        for (let i = 0; i < rail.count; i++) {
          let level = 0;
          let mast = 0;
          for (const p of [i, i + rail.count]) {
            const v = clamp(high - p + 1) * clamp(p - low + 1);
            if (v <= level) continue;
            level = v;
            mast = long ? clamp(1 - Math.abs(head - p) / 7) : 1;
          }
          drawTick(g, rail.x0 + i * rail.step, rail.y, i, level * glow, mast * glow);
        }
        g.globalAlpha = 1;
      },
      { still: calm, hold: () => isOff("rates"), rest: () => !run.current.going },
    );
    paint.current = stage.paint;
    return stage.stop;
  }, [calm]);

  const pick = (i: number) => {
    setAuto(false);
    show(i, true);
  };

  return (
    <div ref={root} className="rs-in" style={{ "--pace": auto ? PACE.auto : PACE.own } as CSSProperties}>
      <div className="rs-head">
        {head}
        <p className="rs-n">Per 1M output tokens on {MODEL.name.replace(/ Instruct$/, "")}, by deadline</p>
      </div>

      <div className="rs-rule">
        <canvas ref={canvas} className="rs-rail" aria-hidden="true" />
        {/* Focus alone stops the cycle, or it would move on under the arrow keys. */}
        <fieldset className="rs-cols" onFocus={() => setAuto(false)}>
          <legend className="sr-only">Deadline</legend>
          {COLS.map((c, i) => (
            <label key={c.h} className="rs-col">
              <input type="radio" name="rate-deadline" value={c.h} checked={i === n} onChange={() => pick(i)} />
              <span className="rs-v num">
                {c.rate} <span>USDG</span>
              </span>
              <span className="rs-h">
                <Dial h={c.h} />
                {c.h} {c.h === 1 ? "hour" : "hours"}
              </span>
              {c.less > 0 && (
                <span className="rs-less">
                  <b>{c.less}% less</b> than 1 hour
                </span>
              )}
            </label>
          ))}
        </fieldset>
      </div>
    </div>
  );
}
