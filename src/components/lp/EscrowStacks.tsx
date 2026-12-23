"use client";

import { useEffect, useRef, useState } from "react";
import { clamp, ease, mix } from "@/lib/line3d";
import { drawLight } from "./FileSheets";
import { Spinner } from "./Spinner";
import { isPaused, startStage, useReducedMotion } from "./motion";
import { isOff, thread } from "./handover";

// The life of one job's money, in the same dark panel as FileSheets.tsx: two
// stacks of hollow glass coins behind two plates. Worked example from whitepaper
// section 8, exact: 2.000 goes in at 01:00, Provider B wins at 1.575 when
// bidding closes two minutes later (0.425 comes back), the results land at
// 05:10, and 24 hours later the job settles at 1.155 (tokens plus the 5% fee),
// so another 0.420 comes back.
// One coin is about 0.10 USDG: 20 coins, of which 4 and then 4 come back.
const NEWS = [
  { t: "You fund the job", at: "01:00" },
  { t: "Provider B wins", at: "01:02" },
  { t: "Results are in", at: "05:10" },
  { t: "Settled", at: "a day later" },
];
const DONE = NEWS.length;

export const COINS = 20;
const HOPS = 4; // coins per refund
const HOP = 0.95; // seconds in the air
const GAP = 0.2; // between two coins

/** Seconds at which each step is done, and when the story starts over. */
const AT = [2.2, 3.6, 8, 10];
const LOOP = 17;
/** When the coins of each refund leave, just after their step is done. */
const LEAVE = [AT[1] + 0.3, AT[3] + 0.3];

const SUMMARY =
  "2.000 USDG goes into escrow at 01:00. At 01:02 Provider B wins at 1.575 and 0.425 comes back. The results arrive at 05:10. After 24 hours the job settles at 1.155, and 0.845 in total has come back to you.";

/** How far a refund has got, 0 to 1. */
const refund = (t: number, i: number) => ease((t - LEAVE[i]) / (HOP + GAP * (HOPS - 1)));

/* ---------- Coins ---------- */

const { sin, cos, PI } = Math;
const TAU = PI * 2;
export const PITCH = 0.5;
/** Height of one coin in a stack, as a part of its radius. */
export const STEP = 0.17;
const THICK = 0.15;

type G = CanvasRenderingContext2D;
type Glass = { body: [number, string][]; rim: [string, string]; line: string };

// Thin glass on the dark panel, drawn with the fine lines of the cards in the
// opening: brighter where it curves away, one streak of light on the left, and
// the far side of every coin showing through.
export const SILVER: Glass = {
  body: [
    [0, "#e6efec57"],
    [0.1, "#e6efec24"],
    [0.24, "#ffffff4d"],
    [0.36, "#e6efec14"],
    [0.86, "#e6efec0f"],
    [1, "#e6efec40"],
  ],
  rim: ["#ffffff4d", "#e6efec14"],
  line: "#dfe8e5",
};
export const GREEN: Glass = {
  body: [
    [0, "#0cdda08c"],
    [0.1, "#0cdda047"],
    [0.24, "#7df3cf80"],
    [0.36, "#0cdda033"],
    [0.86, "#0cdda02b"],
    [1, "#0cdda080"],
  ],
  rim: ["#7df3cf8c", "#0cdda033"],
  line: "#6ff0ca",
};
const PANEL = "#121816";

const bodyOf = (g: G, m: Glass, x: number, r: number) => {
  const paint = g.createLinearGradient(x - r, 0, x + r, 0);
  for (const [at, c] of m.body) paint.addColorStop(at, c);
  return paint;
};

/** The page font, read once: a canvas does not inherit it. */
let family = "";

/** Fills the current path as glass: what lies behind stays visible, but dimmer. */
function glaze(g: G, paint: CanvasGradient, a: number) {
  g.globalAlpha = a * 0.5;
  g.fillStyle = PANEL;
  g.fill();
  g.globalAlpha = a;
  g.fillStyle = paint;
  g.fill();
}

/** The top of a coin: a glass ring around an open middle with a dollar sign in outline. */
function drawFace(g: G, m: Glass, x: number, y: number, r: number, flat: number, a: number) {
  const ry = r * flat;
  const paint = g.createLinearGradient(x - r * 0.7, y - ry, x + r * 0.7, y + ry);
  paint.addColorStop(0, m.rim[0]);
  paint.addColorStop(1, m.rim[1]);
  g.globalAlpha = a;
  g.beginPath();
  g.ellipse(x, y, r, ry, 0, 0, TAU);
  g.ellipse(x, y, r * 0.78, ry * 0.78, 0, 0, TAU);
  g.fillStyle = paint;
  g.fill("evenodd");

  g.strokeStyle = m.line;
  g.lineWidth = 1.05;
  g.beginPath();
  g.ellipse(x, y, r, ry, 0, 0, TAU);
  g.stroke();
  if (flat < 0.12) return;
  g.globalAlpha = a * 0.6;
  g.lineWidth = 0.8;
  g.beginPath();
  g.ellipse(x, y, r * 0.78, ry * 0.78, 0, 0, TAU);
  g.stroke();

  g.globalAlpha = a * 0.85;
  g.save();
  g.translate(x, y);
  g.scale(1, flat);
  family ||= getComputedStyle(g.canvas).fontFamily;
  g.font = `500 ${r.toFixed(1)}px ${family}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 1.2;
  g.strokeText("$", 0, r * 0.05);
  g.restore();
}

/** No two coins of a stack lie exactly on top of each other. */
const nudge = (i: number, r: number) => sin(i * 2.4) * r * 0.018;

/** Coins standing on (at, y). `wave` lifts a coin and puts green light in it, 0 to 1. */
export function drawStack(g: G, m: Glass, at: number, y: number, r: number, n: number, shown = n, wave: (i: number) => number = () => 0) {
  const ry = r * sin(PITCH);
  const thick = r * THICK;
  const paint = bodyOf(g, m, at, r);
  const coins: { x: number; base: number; up: number; v: number }[] = [];
  for (let i = 0; i < n && shown > i; i++) {
    const v = clamp(shown - i);
    const up = wave(i);
    coins.push({ x: at + nudge(i, r), base: y - i * r * STEP - up * r * 0.09 - (1 - v) ** 2 * r * 1.6, up, v });
  }

  // The far side first, so it shows through the near side.
  g.lineWidth = 0.75;
  g.strokeStyle = m.line;
  for (const c of coins) {
    g.globalAlpha = c.v * 0.34;
    g.beginPath();
    g.ellipse(c.x, c.base - thick, r, ry, 0, PI, TAU);
    g.stroke();
  }
  for (const { x, base, up, v } of coins) {
    const face = base - thick;
    g.beginPath();
    g.ellipse(x, base, r, ry, 0, 0, PI);
    g.ellipse(x, face, r, ry, 0, PI, 0, true);
    g.closePath();
    glaze(g, paint, v);
    if (up > 0.02) {
      g.globalAlpha = v * up * 0.6;
      g.fillStyle = "#0cdda0";
      g.fill();
    }
    g.strokeStyle = up > 0.3 ? GREEN.line : m.line;
    g.globalAlpha = v * 0.32;
    g.lineWidth = 0.75;
    g.stroke();
    g.globalAlpha = v * 0.8;
    g.lineWidth = 0.9;
    g.beginPath();
    g.ellipse(x, face, r, ry, 0, 0, PI);
    g.stroke();
  }
  const last = coins[coins.length - 1];
  if (last) drawFace(g, m, last.x, last.base - thick, r, sin(PITCH), last.v);
  g.globalAlpha = 1;
}

/** One coin turning over in the air: silver on the way up, green on the way down. */
function drawFlip(g: G, x: number, y: number, r: number, turn: number) {
  const a = PITCH + turn * TAU;
  const m = a > PI ? GREEN : SILVER;
  const flat = Math.abs(sin(a));
  const ry = r * flat;
  const off = r * THICK * cos(a);
  const front = sin(a) >= 0 ? y - off : y;
  const back = sin(a) >= 0 ? y : y - off;
  g.beginPath();
  g.ellipse(x, Math.max(front, back), r, ry, 0, 0, PI);
  g.ellipse(x, Math.min(front, back), r, ry, 0, PI, TAU);
  g.closePath();
  glaze(g, bodyOf(g, m, x, r), 1);
  g.strokeStyle = m.line;
  g.lineWidth = 0.9;
  g.globalAlpha = 0.8;
  g.stroke();
  g.lineWidth = 0.75;
  g.globalAlpha = 0.3;
  g.beginPath();
  g.ellipse(x, back, r, ry, 0, 0, TAU);
  g.stroke();
  drawFace(g, m, x, front, r, flat, 1);
  g.globalAlpha = 1;
}

/* ---------- The panel ---------- */

export function EscrowStacks() {
  const root = useRef<HTMLDivElement>(null);
  // Steps finished so far. Without motion the finished job shows.
  const [done, setDone] = useState(DONE);
  // The last refund has landed, so what is left is what the job cost.
  const [paid, setPaid] = useState(true);
  const calm = useReducedMotion();

  useEffect(() => {
    const el = root.current;
    const canvas = el?.querySelector("canvas");
    const plates = [...(el?.querySelectorAll<HTMLElement>(".es-plate") ?? [])];
    const [held, back] = el?.querySelectorAll<HTMLElement>("[data-n]") ?? [];
    if (!el || !canvas || plates.length < 2 || !held || !back) return;
    let step = -1;
    let over = true;
    let size = "";
    let top = 0;
    let half = 0;
    let wide = 0;
    let x = [0, 0];

    const { stop } = startStage(
      canvas,
      ({ g, w, h, t: total }) => {
        if (size !== `${w} ${h}`) {
          size = `${w} ${h}`;
          const c = canvas.getBoundingClientRect();
          const box = plates.map((p) => p.getBoundingClientRect());
          top = box[0].top - c.top;
          half = box[0].height / 2;
          wide = box[0].width;
          x = box.map((b) => b.left - c.left + b.width / 2);
        }
        const still = calm || (isPaused() && total === 0);
        const t = still ? LOOP - 2 : (total + thread.lead) % LOOP;
        const now = AT.filter((a) => t >= a).length;
        if (now !== step) setDone((step = now));

        // A new round starts from an empty panel.
        const on = still ? 1 : clamp(t / 0.4) * (1 - ease((t - LOOP + 0.6) / 0.5));
        const poured = still ? COINS : clamp((t - 0.4) * 13, 0, COINS);
        const first = refund(t, 0);
        const second = refund(t, 1);

        if ((second === 1) !== over) setPaid((over = second === 1));

        // Light: what is still held on the left, what came back on the right.
        drawLight(g, w, top + half, half, total, -1, mix(0.12, 0.92, poured / COINS) * mix(1, 0.3, (first + second) / 2) * on);
        drawLight(g, w, top + half, half, total, 1, mix(0.1, 0.95, (first + second) / 2) * on);

        const r = Math.min(wide * 0.36, (top - h * 0.085) / (COINS * STEP + 0.62));
        const floor = top + r * 0.12;

        // The empty place where the money comes back.
        g.globalAlpha = on;
        g.beginPath();
        g.ellipse(x[1], floor, r, r * sin(PITCH), 0, 0, TAU);
        g.fillStyle = "#0a0f0d";
        g.fill();
        g.lineWidth = 1;
        g.strokeStyle = "#ffffff3d";
        g.stroke();
        g.globalAlpha = 1;

        let left = 0;
        let landed = 0;
        const flying: { from: number; to: number; p: number }[] = [];
        for (let i = 0; i < HOPS * 2; i++) {
          const p = (t - LEAVE[Math.floor(i / HOPS)] - (i % HOPS) * GAP) / HOP;
          if (p <= 0) break;
          left++;
          if (p >= 1) landed++;
          else flying.push({ from: COINS - 1 - i, to: i, p });
        }

        // While the job runs, light climbs through the money that is still held.
        const running = clamp((t - AT[1] - 1.7) / 0.4) * (1 - clamp((t - AT[2] + 0.2) / 0.3));
        const wave = (k: number) => running * Math.exp(-((k - ((t * 9) % 26) + 3) ** 2) / 3.2);
        drawStack(g, SILVER, x[0], floor, r, COINS - left, poured, wave);
        if (landed) drawStack(g, GREEN, x[1], floor, r, landed);
        for (const f of flying) {
          const e = ease(f.p);
          const y = mix(floor - f.from * r * STEP, floor - f.to * r * STEP, e) - sin(f.p * PI) * r * 0.7;
          drawFlip(g, mix(x[0], x[1], e), y, r, e);
        }
        canvas.style.opacity = on.toFixed(3);
        thread.coins = { x, floor, r, held: Math.min(COINS - left, Math.floor(poured)), back: landed };

        held.textContent = ((poured / COINS) * 2 - first * 0.425 - second * 0.42).toFixed(3);
        back.textContent = (first * 0.425 + second * 0.42).toFixed(3);
        el.dataset.is =
          t < LEAVE[0] ? "wait" : now === DONE ? (second < 1 ? "back" : "done") : first < 1 ? "back" : "work";
      },
      { still: calm, threshold: 0.35, hold: () => isOff("money") },
    );
    return stop;
  }, [calm]);

  const news = NEWS[Math.max(0, done - 1)];

  return (
    <div ref={root} className="ln-panel es" data-is="done" role="img" aria-label={SUMMARY}>
      <canvas />
      <div className="es-plates">
        <p className="es-plate">
          {paid ? "Job cost" : "In escrow"}
          <b data-n="">1.155</b>
        </p>
        <p className="es-plate is-back">
          Back to you
          <b data-n="">0.845</b>
        </p>
        <span className="es-op">
          <svg className="es-arrow" viewBox="0 0 16 16">
            <path d="M3 8h10M9.2 4 13 8l-3.8 4" />
          </svg>
          <Spinner />
          <svg className="es-check" viewBox="0 0 16 16">
            <path d="m3.4 8.6 3 3 6.2-7" />
          </svg>
        </span>
      </div>
      <p key={news.t} className="es-news">
        {news.t} <b>{news.at}</b>
      </p>
    </div>
  );
}
