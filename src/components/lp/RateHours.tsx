"use client";

import "@/app/landing-rates.css";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import type { WindowH } from "@/lib/dawnbid";
import { drawSolid } from "@/lib/dots3d";
import { WINDOW_FACTOR, getModel } from "@/lib/models";
import { Odometer } from "./Odometer";
import { Reveal } from "./Reveal";
import { isPaused, startStage, useCycle, useReducedMotion } from "./motion";

// One rate, four deadlines. The solid is what fills the wait (a cup, the moon,
// the sun, a tent; same order as SOLIDS in dots3d). Under it stands one mark per hour, as
// tall as the rate at that deadline: the longer the wait, the lower the marks.
const STOPS = [
  { h: 1, say: "Results after lunch", alt: "A cup on a saucer." },
  { h: 6, say: "Results by morning", alt: "A crescent moon and a star." },
  { h: 24, say: "Results by tomorrow", alt: "The sun." },
  { h: 72, say: "Results after the weekend", alt: "A tent." },
] as const;
const N = STOPS.length;
const LAST = STOPS[N - 1].h;

const MODEL = getModel("llama-3.1-8b")!;
const rate = (h: WindowH) => ((MODEL.rateOut * WINDOW_FACTOR[h]) / 1_000_000).toFixed(2);

/** Where an hour stands, 0 to 1. A square root gives the first hours room to breathe. */
const place = (h: number) => (Math.sqrt(h) - 1) / (Math.sqrt(LAST) - 1);

/** The rate at any hour, read between the market's windows, as a share of the 1 h rate. */
const WINDOWS = Object.keys(WINDOW_FACTOR).map(Number) as WindowH[];
function level(h: number) {
  const i = Math.max(1, WINDOWS.findIndex((w) => w >= h));
  const [a, b] = [WINDOWS[i - 1], WINDOWS[i]];
  const f = WINDOW_FACTOR[a] + ((WINDOW_FACTOR[b] - WINDOW_FACTOR[a]) * (h - a)) / (b - a);
  return f / WINDOW_FACTOR[1];
}

const HOURS = Array.from({ length: LAST }, (_, i) => i + 1).map((h) => ({
  h,
  style: { "--x": place(h).toFixed(4), "--l": level(h).toFixed(4), "--h": h } as CSSProperties,
}));

/** Moves a value towards its goal, slow at both ends; it can be sent elsewhere halfway. */
type Ease = { goal: number; mid: number; at: number };
const ease = (e: Ease, dt: number) => {
  const k = 1 - Math.exp(-dt * 6.5);
  e.mid += (e.goal - e.mid) * k;
  e.at += (e.mid - e.at) * k;
  return e.at;
};
const settle = (e: Ease) => {
  e.at = e.mid = e.goal;
};
const still = (goal: number): Ease => ({ goal, mid: goal, at: goal });

export function RateHours({ head }: { head: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const paint = useRef<() => void>(() => {});
  const scene = useRef({
    weights: STOPS.map((_, i) => still(i === 1 ? 1 : 0)),
    spin: still(0),
    leanX: still(0),
    leanY: still(0),
  });
  const [n, setN] = useState(1);
  const [auto, setAuto] = useState(true);
  const calm = useReducedMotion();
  const stop = STOPS[n];

  const show = (next: number) => {
    if (next === n) return;
    const s = scene.current;
    s.weights.forEach((w, i) => (w.goal = i === next ? 1 : 0));
    // One full turn: forwards in time to the right, back to the left.
    s.spin.goal += next > n ? Math.PI * 2 : -Math.PI * 2;
    setN(next);
    if (calm || isPaused()) {
      s.weights.forEach(settle);
      settle(s.spin);
      paint.current();
    }
  };
  const pick = (next: number) => {
    setAuto(false);
    show(next);
  };
  useCycle(root, 3800, () => show((n + 1) % N), auto);

  useEffect(() => {
    if (!canvas.current) return;
    let last = 0;
    const s = scene.current;
    const stage = startStage(
      canvas.current,
      ({ g, w, h, t }) => {
        const dt = Math.min(0.05, Math.max(0, t - last));
        last = t;
        const sway = calm ? 0 : t;
        const size = Math.min(w / 2.3, h / 2.3, 215);
        drawSolid(g, w / 2, h / 2 + Math.sin(sway * 0.9) * 4, size, size < 150 ? 4.5 : 5.5, {
          weights: s.weights.map((x) => ease(x, dt)),
          yaw: ease(s.spin, dt) + Math.sin(sway * 0.55) * 0.26 + ease(s.leanX, dt),
          pitch: Math.sin(sway * 0.4) * 0.05 + ease(s.leanY, dt),
        });
      },
      { still: calm },
    );
    paint.current = stage.paint;
    return stage.stop;
  }, [calm]);

  // The solid turns a little towards the mouse.
  const lean = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    scene.current.leanX.goal = ((e.clientX - r.left) / r.width - 0.5) * 0.7;
    scene.current.leanY.goal = ((e.clientY - r.top) / r.height - 0.5) * 0.4;
  };
  const rest = () => {
    scene.current.leanX.goal = scene.current.leanY.goal = 0;
  };

  return (
    <Reveal className="rs" threshold={0.2}>
      <div ref={root} className="rs-in" data-theme="dark" onPointerMove={lean} onPointerLeave={rest}>
        <div className="rs-head">{head}</div>

        <div className="rs-price" aria-live={auto ? "off" : "polite"}>
          <p key={stop.h} className="rs-say">
            {stop.say}
          </p>
          <p className="rs-v num">
            <Odometer value={rate(stop.h)} roll />
          </p>
          <p className="rs-n">USDG per 1M output tokens on {MODEL.name.replace(/ Instruct$/, "")}</p>
        </div>

        <canvas ref={canvas} className="rs-solid" role="img" aria-label={stop.alt} />

        {/* Focus alone stops the cycle, or it would move on under the arrow keys. */}
        <fieldset className="rs-hours" style={{ "--n": stop.h } as CSSProperties} onFocus={() => setAuto(false)}>
          <legend className="sr-only">Deadline</legend>
          <div className="rs-marks" aria-hidden="true">
            {HOURS.map(({ h, style }) => (
              <i key={h} data-is={h === stop.h ? "end" : h < stop.h ? "on" : undefined} data-odd={(h > 6 && h % 2 > 0) || undefined} style={style} />
            ))}
          </div>
          {STOPS.map((s, i) => (
            <label key={s.h} className="rs-stop" style={{ "--x": place(s.h).toFixed(4) } as CSSProperties}>
              <input type="radio" name="rate-deadline" value={s.h} checked={i === n} onChange={() => pick(i)} />
              <span>{s.h} h</span>
            </label>
          ))}
        </fieldset>
      </div>
    </Reveal>
  );
}
