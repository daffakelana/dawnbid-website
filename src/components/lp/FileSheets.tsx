"use client";

import { useEffect, useRef } from "react";
import { clamp, ease, mix, span } from "@/lib/line3d";
import { Spinner } from "./Spinner";
import { isPaused, startStage, useReducedMotion } from "./motion";
import { isOff } from "./handover";

// One file in, results out, drawn as the interface itself: the file on top, the
// request being answered in the middle, the results file below. A request comes
// from behind the file, gets its label, and drops in behind the results. The
// light on the left is the rows still to go, on the right the rows that are done.
const ROWS = 10_000;
const TICKETS = [
  { q: "I was charged twice", a: "Billing" },
  { q: "Where is my parcel?", a: "Delivery" },
  { q: "I can't log in", a: "Account" },
];

/* One round, in seconds: the file is read, three requests pass, the results stay a moment. */
const LEAD = 1.3;
const STEP = 2.7;
const ANSWER = 1.35; // after a request arrives
const END = LEAD + STEP * (TICKETS.length - 1) + ANSWER;
const ROUND = END + 4;

const settle = (v: number) => 1 - (1 - clamp(v)) ** 4;

/** Light slats from one edge of the panel, as tall as the row in the middle. */
export function drawLight(g: CanvasRenderingContext2D, w: number, y: number, half: number, t: number, side: -1 | 1, power: number) {
  if (power < 0.01) return;
  const step = w < 420 ? 5 : 7.5;
  const n = Math.round((w * 0.17) / step);
  const paint = g.createLinearGradient(0, y - half, 0, y + half);
  ["#c4f5e4", "#0cdda0", "#00b97c", "#0cdda0", "#c4f5e4"].forEach((c, i) => paint.addColorStop(i / 4, c));
  g.fillStyle = paint;
  for (let i = 0; i < n; i++) {
    const x = side < 0 ? i * step : w - i * step - step * 0.6;
    // Rows move to the right: towards the request on the left, away from it on the right.
    const wave = 0.5 + 0.5 * Math.sin(t * 2.6 + side * i * 0.62);
    const gap = half * (0.05 + 0.34 * wave);
    g.globalAlpha = power * (1 - i / n) ** 1.25;
    g.fillRect(x, y - half, step * 0.6, half - gap);
    g.fillRect(x, y + gap, step * 0.6, half - gap);
  }
  g.globalAlpha = 1;
}

export function FileSheets() {
  const root = useRef<HTMLDivElement>(null);
  const calm = useReducedMotion();

  useEffect(() => {
    const el = root.current;
    const canvas = el?.querySelector("canvas");
    const slot = el?.querySelector<HTMLElement>(".fi-slot");
    const read = el?.querySelector<HTMLElement>(".is-in b");
    const done = el?.querySelector<HTMLElement>(".is-out b");
    if (!el || !canvas || !slot || !read || !done) return;
    const requests = [...el.querySelectorAll<HTMLElement>(".is-req")];
    const log = [...el.querySelectorAll<HTMLElement>(".fi-log > span")];
    const write = (node: HTMLElement, rows: number) => {
      const text = `${Math.round(rows).toLocaleString("en-US")} rows`;
      if (node.textContent !== text) node.textContent = text;
    };
    let width = 0;
    let mid = 0;
    let half = 0;

    const { stop } = startStage(
      canvas,
      ({ g, w, t }) => {
        if (w !== width) {
          width = w;
          const box = slot.getBoundingClientRect();
          half = box.height / 2;
          mid = box.top - canvas.getBoundingClientRect().top + half;
        }
        const still = calm || (isPaused() && t === 0);
        const r = still ? ROUND - 1 : t % ROUND;
        const again = !still && t >= ROUND;
        const clear = again ? 1 - span(r, 0, 0.5) : 0; // the last round leaving

        let state = clear > 0.5 ? "done" : "wait";
        const past: number[] = [];
        requests.forEach((row, i) => {
          const p = r - LEAD - i * STEP;
          const last = i === TICKETS.length - 1;
          const into = settle(p / 0.75);
          const out = last ? 0 : ease((p - STEP + 0.15) / 0.5);
          const shown = last && r < LEAD ? clear : clamp(p / 0.22) * (1 - ease((out - 0.35) / 0.65));
          const y = last && r < LEAD ? 0 : mix(-0.94, 0, into) + out * 0.94;
          const size = last && r < LEAD ? 1 : mix(0.84, 1, into) - out * 0.12;
          row.style.opacity = shown.toFixed(3);
          row.style.transform = `translateY(${(y * 100).toFixed(2)}%) scale(${size.toFixed(4)})`;
          row.style.setProperty("--turn", `${Math.round(p * 230) % 360}deg`);
          const answered = p >= ANSWER || (last && r < LEAD);
          row.toggleAttribute("data-done", answered);
          if (p >= 0) state = answered ? "done" : "work";

          past[i] = r < LEAD ? clear : settle((p - ANSWER - 0.2) / 0.6);
          log[i].style.transform = `translateY(${r < LEAD ? 0 : ((1 - past[i]) * 10).toFixed(1)}px)`;
        });
        // A narrow panel has room for one answer: each takes the place of the last.
        log.forEach((item, i) => {
          item.style.opacity = (past[i] * (w < 420 && i + 1 < past.length ? 1 - past[i + 1] : 1)).toFixed(3);
        });

        // The count rises while requests run, and lands with the last answer.
        const ran = clamp((r - LEAD - 0.4) / (END - LEAD - 0.4));
        write(read, ROWS * (still ? 1 : settle((r - 0.15) / 1)));
        write(done, ROWS * (r < 0.5 && again ? clear : ran));
        el.dataset.is = state;
        el.toggleAttribute("data-ready", r >= END || clear > 0.5);

        const on = r < LEAD ? 1 - clear : 1;
        drawLight(g, w, mid, half, t, -1, mix(0.9, 0.14, ran) * on);
        drawLight(g, w, mid, half, t, 1, Math.max(mix(0.1, 0.95, ran) * on, clear * 0.95));
      },
      { still: calm, hold: () => isOff("row") || isOff("file") },
    );
    return stop;
  }, [calm]);

  return (
    <div ref={root} className="ln-panel ln-file" data-is="done" data-ready="">
      <canvas
        role="img"
        aria-label="The file support-tickets.jsonl goes in. Each ticket gets a label, such as Delivery. A results file with the same 10,000 rows comes out."
      />
      <div className="fi" aria-hidden="true">
        <div className="fi-rows">
          <p className="fi-row is-in">
            support-tickets.jsonl <b>10,000 rows</b>
          </p>
          <div className="fi-slot">
            {TICKETS.map((x) => (
              <p key={x.a} className="fi-row is-req">
                {x.q} <b className="fi-tag">{x.a}</b>
              </p>
            ))}
          </div>
          <p className="fi-row is-out">
            results.jsonl <b>10,000 rows</b>
          </p>
          <span className="fi-op">
            <svg viewBox="0 0 16 16">
              <path d="M8 3v10M4 9.2 8 13l4-3.8" />
            </svg>
          </span>
          <span className="fi-op is-2">
            <Spinner />
            <svg className="fi-check" viewBox="0 0 16 16">
              <path d="m3.4 8.6 3 3 6.2-7" />
            </svg>
          </span>
        </div>
        <p className="fi-log">
          {TICKETS.map((x) => (
            <span key={x.a}>
              {x.q} <b className="fi-tag">{x.a}</b>
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
