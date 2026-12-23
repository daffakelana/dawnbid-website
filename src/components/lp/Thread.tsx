"use client";

import { useEffect, useRef } from "react";
import { camera, clamp, drawGpu, ease, mix, placed, skinFor, type Camera } from "@/lib/line3d";
import { GPU_IN, SLOT, TOWER, TOWERS, clipAbove, gpuAt, sized } from "@/lib/lineAuction";
import { DEPTH, ringAt } from "./BidZoom";
import { COINS, GREEN, PITCH, SILVER, STEP, THICK, drawMark, drawStack } from "./EscrowStacks";
import { drawLight } from "./FileSheets";
import { globeRadius } from "./ProviderGlobe";
import { TICK, drawTick } from "./RateHours";
import { isPaused, useReducedMotion } from "./motion";
import { thread, type Part } from "./handover";

// One object that travels down the page and becomes the picture of each next
// section: the GPUs slide out of their servers and fly into the ring, the winning bar unfolds
// into a sheet of work, the pile of sheets slides into the panel as one file,
// the panel moves over and its rows turn into the escrow, it opens to the width
// of the page while the coins land on edge as the ticks of a rule, and at last
// these fall apart into the agent's words, the providers on the globe and the
// questions.
//
// Every leg runs between two places on the page and follows the scroll, both
// ways. The sections keep their own drawings; this canvas only shows what is
// between them. Reduced motion: it is not there, and each section stands alone.

type G = CanvasRenderingContext2D;
type Box = { x: number; y: number; w: number; h: number };
type Rgb = [number, number, number, number];
type Frame = { g: G; k: number; t: number; dark: boolean };
type Leg = {
  /** Scroll positions between which it runs; null while its elements are missing. */
  span: (vh: number) => [number, number] | null;
  /** Not shown from the start of the leg, and not shown until its end. */
  from: Part[];
  to: Part[];
  draw: (f: Frame) => void;
  at?: [number, number] | null;
};

const { sin, cos, PI, min, max, sqrt } = Math;
const TAU = PI * 2;
/** The escrow story starts with all coins on the stack (EscrowStacks.tsx pours them until then). */
const LEAD = 2;
/** Part of a leg in which the drawing changes places with the real thing. */
const SWAP = 0.09;

const $ = (sel: string) => document.querySelector<HTMLElement>(sel);
const $$ = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};
const mixBox = (a: Box, b: Box, m: number): Box => ({ x: mix(a.x, b.x, m), y: mix(a.y, b.y, m), w: mix(a.w, b.w, m), h: mix(a.h, b.h, m) });
/** A section that is dark from edge to edge (its colour runs on beside its own box). */
const nightOf = (el: Element): Box => ({ ...boxOf(el), x: 0, w: document.documentElement.clientWidth });
/** Smaller around its middle. */
const shrink = (b: Box, s: number): Box => ({ x: b.x + (b.w * (1 - s)) / 2, y: b.y + (b.h * (1 - s)) / 2, w: b.w * s, h: b.h * s });
const within = (b: Box, outer: Box): Box => ({ x: (b.x - outer.x) / outer.w, y: (b.y - outer.y) / outer.h, w: b.w / outer.w, h: b.h / outer.h });
const place = (b: Box, outer: Box): Box => ({ x: outer.x + b.x * outer.w, y: outer.y + b.y * outer.h, w: b.w * outer.w, h: b.h * outer.h });

const rgb = (s: string): Rgb => {
  const v = s.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
  const unit = s.startsWith("color(") ? 255 : 1; // color-mix() comes back as parts of 1
  return [v[0] * unit, v[1] * unit, v[2] * unit, v[3] ?? 1];
};
const tint = (a: Rgb, b: Rgb, m: number) =>
  `rgba(${mix(a[0], b[0], m).toFixed(0)},${mix(a[1], b[1], m).toFixed(0)},${mix(a[2], b[2], m).toFixed(0)},${mix(a[3], b[3], m).toFixed(3)})`;
const mixRgb = (a: Rgb, b: Rgb, m: number): Rgb => [mix(a[0], b[0], m), mix(a[1], b[1], m), mix(a[2], b[2], m), mix(a[3], b[3], m)];
const rgb2 = (s: string) => tint(rgb(s), rgb(s), 0);
const PANEL: Rgb = [18, 24, 22, 1];
const ROW: Rgb = [28, 35, 33, 1];
const LIT: Rgb = [12, 221, 160, 1];
const MINT: Rgb = [196, 245, 228, 1];
const COIN: Rgb = [200, 210, 207, 1];

/** Progress of the movement; the first and last part of a leg stand still for the swap. */
const moved = (k: number) => ease((k - SWAP) / (1 - SWAP * 2));
/** Seen only between the two real things. */
const seen = (k: number) => min(clamp(k / SWAP), clamp((1 - k) / SWAP));
/** Grains that are words are never drawn over the words themselves: they come after those have gone, and go before those are there. */
const afterWords = (k: number) => ease((k - SWAP) / 0.06);
const beforeWords = (k: number) => 1 - ease((k - 1 + SWAP + 0.07) / 0.07);
/** Progress of one of many things that leave one after another; `i` from 0 to 1. */
const turnOf = (m: number, i: number, each = 0.55) => ease((m - i * (1 - each)) / each);
/** A number between 0 and 1 that is always the same for i. */
const chance = (i: number) => {
  const v = sin(i * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** A plate with the hairline of the dark panels: lit in two corners. */
function drawPlate(g: G, b: Box, fill: string, alpha: number, light = 1) {
  if (alpha <= 0.01 || b.h < 0.5) return;
  const base = g.globalAlpha;
  g.globalAlpha = base * alpha;
  g.beginPath();
  g.roundRect(b.x, b.y, b.w, b.h, min(4, b.h / 2));
  g.fillStyle = fill;
  g.fill();
  const edge = g.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
  edge.addColorStop(0, `rgba(255,255,255,${0.6 * light})`);
  edge.addColorStop(0.4, `rgba(255,255,255,${0.1 * light})`);
  edge.addColorStop(0.7, `rgba(255,255,255,${0.1 * light})`);
  edge.addColorStop(1, `rgba(255,255,255,${0.5 * light})`);
  g.lineWidth = 1;
  g.strokeStyle = edge;
  g.stroke();
  g.globalAlpha = base;
}

/** The travelling panel itself. */
function drawFrame(g: G, b: Box, fill: string, line: string | null, top = 12, bottom = 12) {
  g.beginPath();
  g.roundRect(b.x, b.y, b.w, b.h, [top, top, bottom, bottom]);
  g.fillStyle = fill;
  g.fill();
  if (!line) return;
  g.lineWidth = 1;
  g.strokeStyle = line;
  g.stroke();
}

/** The same frame on its way to an arch or back: its sides run out downwards, `tail` is what is left of them after `reach` pixels. */
function drawArch(g: G, b: Box, fill: Rgb, line: Rgb, top: number, bottom: number, tail: number, reach = b.h) {
  const fade = ([r, green, blue, a]: Rgb) => {
    const paint = g.createLinearGradient(0, b.y + 1.5, 0, b.y + 1.5 + max(2, reach));
    paint.addColorStop(0, `rgba(${r},${green},${blue},${a})`);
    paint.addColorStop(1, `rgba(${r},${green},${blue},${a * tail})`);
    return paint;
  };
  g.beginPath();
  g.roundRect(b.x, b.y, b.w, b.h, [top, top, bottom, bottom]);
  g.fillStyle = fade(fill);
  g.fill();
  g.lineWidth = 1;
  g.strokeStyle = fade(line);
  if (tail < 1 && bottom < 1) {
    g.beginPath();
    g.moveTo(b.x, b.y + b.h);
    g.arcTo(b.x, b.y, b.x + top, b.y, top);
    g.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + top, top);
    g.lineTo(b.x + b.w, b.y + b.h);
  }
  g.stroke();
}

let spare: HTMLCanvasElement | null = null;
/** A stack that fades as one picture. A canvas filter would do the same, but at a few frames per second. */
function fadeStack(g: CanvasRenderingContext2D, alpha: number, skin: typeof SILVER, x: number, y: number, r: number, n: number, shown = n) {
  if (n <= 0 || alpha <= 0) return;
  if (alpha >= 1) return drawStack(g, skin, x, y, r, n, shown);
  spare ??= document.createElement("canvas");
  const s = spare.getContext("2d");
  if (!s) return;
  const d = g.getTransform().a;
  const box = { x: x - r * 1.2, y: y - n * r * STEP - r * 2.8, w: r * 2.4, h: n * r * STEP + r * 4 };
  const [w, h] = [Math.ceil(box.w * d), Math.ceil(box.h * d)];
  // It only ever grows: a new size on every frame would cost more than the drawing.
  if (spare.width < w) spare.width = w;
  if (spare.height < h) spare.height = h;
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.clearRect(0, 0, spare.width, spare.height);
  s.lineJoin = s.lineCap = "round";
  s.setTransform(d, 0, 0, d, -box.x * d, -box.y * d);
  drawStack(s, skin, x, y, r, n, shown);
  g.globalAlpha = alpha;
  g.drawImage(spare, 0, 0, w, h, box.x, box.y, w / d, h / d);
}

/* ---------- The legs ---------- */

/** From the middle of one element to the middle of another: when it leaves and when it has arrived. */
function between(a: Element | null, b: Element | null, section: string, vh: number, leave: number, arrive: number): [number, number] | null {
  const home = document.getElementById(section);
  if (!a || !b || !home) return null;
  const y = window.scrollY;
  const [p, q] = [boxOf(a), boxOf(b)];
  const start = p.y + p.h / 2 + y - leave * vh;
  // A link to the section must find its picture there.
  const end = min(q.y + q.h / 2 + y - arrive * vh, home.getBoundingClientRect().top + y - 90);
  return [start, max(end, start + 160)];
}

/** 1. The GPUs rise out of the three servers and take their places in the ring. */
const cards: Leg = {
  from: ["hero"],
  to: ["ring"],
  span: () => {
    const zoom = $("#zoom");
    return zoom && $(".ln-hero canvas") ? [0, zoom.getBoundingClientRect().top + window.scrollY - 2] : null; // the browser stops on whole pixels
  },
  draw({ g, k, dark }) {
    const hero = thread.hero;
    const from = $(".ln-hero canvas");
    const to = $(".ln-zoom canvas");
    if (!hero || !from || !to) return;
    const a = boxOf(from);
    const b = boxOf(to);
    const { p, sway } = thread.ring;
    const ring = ringAt(p, sway, b.w, b.h);
    const skin = skinFor(dark);
    for (const i of [1, 0, 2]) {
      const goal = ring.cards.find((c) => c.k === i);
      if (!goal) continue;
      // B stands highest, so it leaves first.
      const u = clamp(k * 1.1 - [0.05, 0, 0.1][i]);
      const out = mix(hero.out[i], 1, ease(u / 0.1));
      const m = ease((u - 0.08) / 0.92);
      const spot = gpuAt(i, out);
      if (m <= 0) {
        // Still in the opening's own view, coming out of the server.
        const seenFrom: Camera = (v) => {
          const s = hero.cam(v);
          return [s[0] + a.x, s[1] + a.y, s[2]];
        };
        g.save();
        clipAbove(g, placed(seenFrom, TOWERS[i]), TOWER.H, SLOT.X, SLOT.Z);
        drawGpu(g, sized(seenFrom, spot, GPU_IN), { skin, ry: -PI / 2, spin: hero.spin });
        g.restore();
        continue;
      }
      const c0 = hero.cam(spot);
      const c1 = ring.cam(goal.pos);
      const eye = DEPTH + c1[2];
      const lift = sin(m * PI);
      // It turns the same way as the others and just over half way round.
      const first = hero.yaw - PI / 2;
      const last = goal.a - TAU * Math.round((goal.a - first - 3.4) / TAU);
      const y = mix(a.y + c0[1], b.y + c1[1], m) - lift * 14;
      // On the way it stays below the nav instead of leaving with the opening.
      const held = max(0, 130 - y) * ease(m * 7) * (1 - ease((m - 0.55) / 0.45));
      const own = camera({
        yaw: mix(first, last, m),
        pitch: mix(hero.pitch, ring.pitch, m) + lift * 0.12,
        scale: (hero.scale * GPU_IN) ** (1 - m) * ((ring.scale * DEPTH) / eye) ** m,
        x: mix(a.x + c0[0], b.x + c1[0], m),
        y: y + held,
        f: m < 0.01 ? 0 : eye / m,
      });
      // The last stretch settles into the ring's own perspective.
      const target = placed(ring.cam, goal.pos, goal.a);
      const w = ease((m - 0.7) / 0.3);
      const cam: Camera = (v) => {
        const s = own(v);
        if (!w) return s;
        const e = target(v);
        return [mix(s[0], e[0] + b.x, w), mix(s[1], e[1] + b.y, w), s[2]];
      };
      drawGpu(g, cam, { skin, spin: mix(hero.spin, sway * 0.9, m) + m * 9 });
    }
  },
};

/** The sheet of WorkHours, folded corner and all, at any size. */
function drawSheet(g: G, b: Box, fold: number, fill: string, line: string, tilt: number, alpha: number, rows: string | null = null) {
  const base = g.globalAlpha;
  g.save();
  g.globalAlpha = base * alpha;
  g.translate(b.x + b.w / 2, b.y + b.h / 2);
  g.rotate(tilt);
  g.translate(-b.w / 2, -b.h / 2);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(b.w - fold, 0);
  g.lineTo(b.w, fold);
  g.lineTo(b.w, b.h);
  g.lineTo(0, b.h);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 1.1;
  g.strokeStyle = line;
  g.stroke();
  if (fold > 1) {
    g.beginPath();
    g.moveTo(b.w - fold, 0);
    g.lineTo(b.w - fold, fold);
    g.lineTo(b.w, fold);
    g.stroke();
  }
  if (rows) {
    // The same rows as on the sheet itself, in parts of its drawing (276 by 348).
    g.beginPath();
    for (let r = 0; r < 4; r++) {
      const y = ((72 + r * 19) / 348) * b.h;
      for (const [x, w] of [[22, 38], [74, 70 + ((r * 37) % 58)], [218, 36]]) {
        g.moveTo((x / 276) * b.w, y);
        g.lineTo(((x + w) / 276) * b.w, y);
      }
    }
    g.lineWidth = 1.5;
    g.strokeStyle = rows;
    g.stroke();
  }
  g.restore();
}

function drawAnswer(g: G, b: Box, m: number, radius: number, alpha = 1) {
  const base = g.globalAlpha;
  g.globalAlpha = base * alpha;
  const paint = g.createLinearGradient(b.x, 0, b.x + b.w, 0);
  paint.addColorStop(0, tint(LIT, LIT, 0));
  paint.addColorStop(1, tint(LIT, MINT, m));
  g.beginPath();
  g.roundRect(b.x, b.y, b.w, b.h, radius);
  g.fillStyle = paint;
  g.fill();
  g.globalAlpha = base;
}

const rowOf = (dark: boolean, alpha: number) => (dark ? `rgba(58,66,64,${alpha.toFixed(3)})` : `rgba(207,214,212,${alpha.toFixed(3)})`);
const paperOf = (dark: boolean): [Rgb, Rgb] => [
  dark ? [32, 36, 35, 1] : [255, 255, 255, 1],
  dark ? [207, 216, 213, 1] : [56, 64, 62, 1],
];

/** 2. The winning bar comes loose, and a sheet of work unfolds around it. */
const bar: Leg = {
  from: ["bar"],
  to: ["sheet"],
  span: (vh) => between($(".ln-lane.is-won .ln-lane-bar") ?? $(".ln-lane-bar"), $(".wk-sheet .wk-out"), "work", vh, 0.2, 0.6),
  draw({ g, k, dark }) {
    const from = $(".ln-lane.is-won .ln-lane-bar") ?? $(".ln-lane-bar");
    const strip = $(".wk-sheet .wk-out");
    const sheet = $(".wk-sheet");
    if (!from || !strip || !sheet) return;
    const m = moved(k);
    const goal = boxOf(strip);
    const b = mixBox(boxOf(from), goal, m);
    // Sideways first, out of the way of the words under it.
    const side = ease((k - SWAP) / 0.45);
    const start = boxOf(from);
    b.x = mix(start.x, goal.x, side);
    b.w = mix(start.w, goal.w, side); // with it, so the right edge stays inside the page
    const open = ease((k - 0.42) / 0.5);
    const full = boxOf(sheet);
    const grow = {
      x: b.x - (goal.x - full.x) * open,
      y: b.y - (goal.y - full.y) * open,
      w: b.w + (full.w - goal.w) * open,
      h: b.h + (full.h - goal.h) * open,
    };
    g.globalAlpha = seen(k);
    const [paper, ink] = paperOf(dark);
    if (open > 0) drawSheet(g, grow, 31 * (full.w / 276) * open, tint(paper, paper, 0), tint(ink, ink, 0), 0, clamp(open * 5), rowOf(dark, ease((open - 0.6) / 0.4)));
    drawAnswer(g, b, m, mix(8, 0, m));
  },
};

/** 3. The pile draws together and slides into the dark panel as its first row. */
const pile: Leg = {
  from: ["pile"],
  to: ["row"],
  span: (vh) => {
    const sheets = $$(".wk-sheet");
    const list = $(".wk-list");
    const last = sheets[sheets.length - 1];
    const leg = between(last, $(".fi-row.is-in"), "how", vh, 0.4, 0.62);
    if (!leg || !list || !last) return null;
    // Not before the last sheet has landed: that is when the list runs out under it.
    const landed = list.getBoundingClientRect().bottom + window.scrollY - parseFloat(getComputedStyle(last).top) - last.offsetHeight;
    return [landed, max(leg[1], landed + 200)];
  },
  draw({ g, k, dark }) {
    const row = $(".fi-row.is-in");
    const dark0 = $(".ln-file");
    if (!row || !dark0) return;
    const room = boxOf(dark0);
    const goal = boxOf(row);
    const m = moved(k);
    const [paper, ink] = paperOf(dark);
    g.globalAlpha = seen(k);
    const sheets = $$(".wk-sheet");
    const n = sheets.length;
    sheets.forEach((el, i) => {
      // The front sheet leads, the others fall in behind it.
      const q = turnOf(m, (n - 1 - i) / n, 0.7);
      const from = boxOf(el);
      const b = mixBox(from, goal, q);
      // Dark only once it is over the dark panel.
      const turn = ease((b.y + b.h / 2 - room.y - 12) / 110);
      const tilt = sin(q * PI) * (i % 2 ? -0.16 : 0.12) * (1 - i / 9);
      drawSheet(g, b, 31 * (from.w / 276) * (1 - turn), tint(paper, ROW, turn), tint(ink, [120, 130, 126, 1], turn), tilt, 1, rowOf(dark, 1 - ease((q - 0.3) / 0.3)));
      const out = el.querySelector(".wk-out");
      if (!out || tilt > 0.5) return;
      const s = within(boxOf(out), from);
      g.save();
      g.translate(b.x + b.w / 2, b.y + b.h / 2);
      g.rotate(tilt);
      g.translate(-b.x - b.w / 2, -b.y - b.h / 2);
      drawAnswer(g, place(s, b), 1, 0, 1 - ease((q - 0.5) / 0.3));
      g.restore();
    });
    drawPlate(g, goal, tint(ROW, ROW, 0), ease((m - 0.86) / 0.14));
  },
};

/** 4. The panel moves over. Its file and results rows become the two plates of the escrow. */
const panel: Leg = {
  from: ["file"],
  to: ["money"],
  span: (vh) => between($(".ln-file"), $(".es"), "money", vh, 0.26, 0.68),
  draw({ g, k, t, dark }) {
    const from = $(".ln-file");
    const to = $(".es");
    const rows = [".fi-row.is-in", ".fi-slot", ".fi-row.is-out"].map($);
    const plates = $$(".es-plate");
    if (!from || !to || rows.some((r) => !r) || plates.length < 2) return;
    const [a, b] = [boxOf(from), boxOf(to)];
    const m = moved(k);
    const waist = sin(m * PI);
    const way = mixBox(a, b, m);
    // Sideways only between the two texts: the first has left, the second is not there yet.
    way.x = mix(a.x, b.x, ease((k - 0.42) / 0.3));
    const f = shrink(way, 1 - waist * 0.16);
    g.globalAlpha = seen(k);
    drawFrame(g, f, tint(PANEL, PANEL, 0), dark ? "#ffffff14" : null);

    const [top, mid, low] = rows.map((r) => within(boxOf(r!), a));
    const [left, right] = plates.map((p) => within(boxOf(p), b));
    const slats = place({ x: 0, y: mix(mid.y + mid.h / 2, left.y + left.h / 2, m), w: 1, h: mix(mid.h, left.h, m) }, f);
    g.save();
    g.beginPath();
    g.roundRect(f.x, f.y, f.w, f.h, 12);
    g.clip();
    const alpha = g.globalAlpha;
    g.translate(f.x, 0);
    drawLight(g, f.w, slats.y, slats.h / 2, t, -1, alpha * mix(0.14, 0.3 + waist * 0.5, m));
    drawLight(g, f.w, slats.y, slats.h / 2, t, 1, alpha * mix(0.95, 0.2, m));
    g.restore();
    g.globalAlpha = alpha;

    // The money is counted out on the way, so the stack stands when the panel arrives.
    const c = thread.coins;
    if (c) {
      g.save();
      g.beginPath();
      g.roundRect(f.x, f.y, f.w, f.h, 12);
      g.clip();
      fadeStack(g, alpha, SILVER, f.x + (c.x[0] / b.w) * f.w, f.y + (c.floor / b.h) * f.h, (c.r * f.w) / b.w, COINS, COINS * clamp((m - 0.42) / 0.5));
      g.restore();
      g.globalAlpha = alpha;
    }

    const q = ease((m - 0.08) / 0.84);
    const row = tint(ROW, [38, 47, 44, 1], q);
    // The request between them has done its work and closes up.
    const closing = ease(m / 0.45);
    const rest = place({ x: mid.x + (mid.w * closing) / 2.4, y: mid.y + (mid.h * closing) / 2, w: mid.w * (1 - closing / 1.2), h: mid.h * (1 - closing) }, f);
    drawPlate(g, rest, "#2f3a36", 1 - closing);
    drawPlate(g, place(mixBox(top, left, q), f), row, 1);
    drawPlate(g, place(mixBox(low, right, q), f), row, 1);
    // The two round marks on the joints run together into one.
    const size = mix(42, plates[0].offsetWidth < 180 ? 34 : 42, m) / 2;
    const joints = [(top.y + top.h + mid.y) / 2, (mid.y + mid.h + low.y) / 2];
    joints.forEach((y) => {
      const c = place({ x: 0.5, y: mix(y, left.y + left.h / 2, q), w: 0, h: 0 }, f);
      g.beginPath();
      g.arc(c.x, c.y, size, 0, TAU);
      g.fillStyle = tint(PANEL, PANEL, 0);
      g.fill();
      g.strokeStyle = "#ffffff70";
      g.lineWidth = 1;
      g.stroke();
    });
  },
};

/** A coin that turns on its edge while it shrinks to a tick of the rule: `end` is half the height of that tick. */
function drawEdge(g: G, x: number, y: number, r: number, end: number, q: number, ink: Rgb, goal: Rgb, alpha: number) {
  const R = mix(r, end, ease((q - 0.35) / 0.65));
  const flat = mix(sin(PITCH), 1, ease(q / 0.5));
  const turn = ease(q) * PI * 1.5;
  const wide = max(0.02, Math.abs(cos(turn)));
  const line = tint(ink, goal, q);
  g.globalAlpha = alpha * 0.55;
  g.fillStyle = "#101211";
  g.beginPath();
  g.ellipse(x, y, R * wide, R * flat, 0, 0, TAU);
  g.fill();
  g.strokeStyle = line;
  g.lineWidth = 1;
  g.globalAlpha = alpha * 0.4;
  g.beginPath();
  g.ellipse(x + R * THICK * sin(turn), y, R * wide, R * flat, 0, 0, TAU);
  g.stroke();
  g.globalAlpha = alpha * 0.95;
  g.beginPath();
  g.ellipse(x, y, R * wide, R * flat, 0, 0, TAU);
  g.stroke();
  if (R > 12 && wide > 0.12) drawMark(g, line, x, y, R, wide, flat, alpha);
}

/** 5. The panel opens to the full width of the page, and each coin of the escrow lands on its edge as a tick of the rule. */
const deal: Leg = {
  from: ["money"],
  to: ["rates"],
  span: (vh) => between($(".es"), $(".rs-rail"), "rates", vh, 0.26, 0.5),
  draw({ g, k, t }) {
    const from = $(".es");
    const to = $("#rates");
    const canvas = $(".rs-rail");
    const plates = $$(".es-plate");
    const { coins: c, rail } = thread;
    if (!from || !to || !canvas || !rail || plates.length < 2) return;
    const a = boxOf(from);
    const b = nightOf(to);
    const m = moved(k);
    // Down first, so it does not open over the words beside it.
    const down = ease(m / 0.85);
    const open = ease((m - 0.15) / 0.85);
    const f = { x: mix(a.x, b.x, open), y: mix(a.y, b.y, down), w: mix(a.w, b.w, open), h: mix(a.h, b.h, open) };
    const round = 12 * (1 - open);
    const alpha = seen(k);
    g.globalAlpha = alpha;
    drawFrame(g, f, tint(PANEL, rgb(getComputedStyle(to).backgroundColor), m), null, round, round);

    const [left, right] = plates.map((p) => within(boxOf(p), a));
    g.save();
    g.beginPath();
    g.roundRect(f.x, f.y, f.w, f.h, round);
    g.clip();
    g.save();
    g.translate(f.x, 0);
    const slats = place({ x: 0, y: left.y + left.h / 2, w: 1, h: left.h * (1 - ease(m * 2.4)) }, f);
    drawLight(g, f.w, slats.y, slats.h / 2, t, -1, alpha * 0.3 * (1 - ease(m * 2)));
    drawLight(g, f.w, slats.y, slats.h / 2, t, 1, alpha * 0.95 * (1 - ease(m * 2)));
    g.restore();

    const box = boxOf(canvas);
    const rule = place(within(box, b), f);
    const y1 = rule.y + (rail.y / box.h) * rule.h;
    const xOf = (i: number) => rule.x + ((rail.x0 + i * rail.step) / box.w) * rule.w;

    // The two plates sink into the line the ticks stand on.
    g.globalAlpha = alpha;
    const sink = ease((m - 0.05) / 0.5);
    [left, right].forEach((p, i) => {
      const flat = { x: i / 2, y: (y1 - f.y) / f.h, w: 0.5, h: 0.002 };
      drawPlate(g, place(mixBox(p, flat, sink), f), "rgba(38,47,44,.94)", 1 - ease((sink - 0.6) / 0.4));
    });

    const total = c ? c.held + c.back : 0;
    if (c && total) {
      const foot = f.y + (c.floor / a.h) * f.h;
      const at = c.x.map((x) => f.x + (x / a.w) * f.w);
      const go = clamp((m - 0.06) / 0.86);
      const EACH = 0.45;
      // They leave from the top, one side after the other, and are set down from left to right.
      const order = [
        ...Array.from({ length: c.held }, (_, i) => ({ side: 0, level: i, turn: (c.held - i) / c.held })),
        ...Array.from({ length: c.back }, (_, i) => ({ side: 1, level: i, turn: (c.back - i) / c.back })),
      ].sort((p, q) => p.turn - q.turn);
      const lit = rail.stops[rail.lit];
      const goals = order.map((_, j) => Math.round(((j + 0.5) / total) * rail.count - 0.5));
      goals[Math.min(total - 1, Math.floor((lit / rail.count) * total))] = lit;
      const flights = order.map((o, j) => ({ ...o, goal: goals[j], q: turnOf(go, j / total, EACH) }));
      fadeStack(g, alpha, SILVER, at[0], foot, c.r, flights.filter((o) => o.side === 0 && o.q <= 0).length);
      fadeStack(g, alpha, GREEN, at[1], foot, c.r, flights.filter((o) => o.side === 1 && o.q <= 0).length);

      // The ticks between two coins come up as the row passes them.
      const landed = new Set(flights.filter((o) => o.q >= 1).map((o) => o.goal));
      const mast = ease((m - 0.85) / 0.15);
      for (let i = 0; i < rail.count; i++) {
        const there = landed.has(i) ? 1 : goals.includes(i) ? 0 : ease((go - EACH - (i / rail.count) * (1 - EACH) + 0.02) / 0.08);
        if (there > 0) drawTick(g, xOf(i), y1, i, i === lit ? 1 : 0, mast, alpha * there);
      }
      for (const { side, level, goal, q } of flights) {
        if (q <= 0 || q >= 1) continue;
        const y = mix(foot - level * c.r * STEP - c.r * THICK, y1, q) - sin(q * PI) * c.r * 1.3;
        drawEdge(g, mix(at[side], xOf(goal), q), y, c.r, TICK, q, side ? LIT : COIN, goal === lit ? LIT : COIN, alpha);
      }
    }
    g.restore();
  },
};

/* ---------- Grains: the ticks, the agent's words, the providers ---------- */

type Grain = { x: number; y: number; ink: Rgb };
const GRAINS = 460;

/** Points on the ticks of the rule; parts of the size of its canvas. */
function readRail(canvas: HTMLElement): Grain[] {
  const { rail } = thread;
  const { clientWidth: w, clientHeight: h } = canvas;
  if (!rail || !w) return [];
  return Array.from({ length: GRAINS }, (_, n) => {
    const i = Math.floor(chance(n) * rail.count);
    return { x: (rail.x0 + i * rail.step) / w, y: (rail.y + (chance(n + 5) - 0.5) * TICK * 2) / h, ink: i === rail.stops[rail.lit] ? LIT : COIN };
  });
}

const WORDS = ".cx-tab, .cx-ask, .cx-call, .cx-out, .cx-pol-title, .cx-rows dt, .cx-rows dd, .cx-never, summary";

/** Points along the lines of text in a box; parts of the box's size. */
function readWords(box: HTMLElement): Grain[] {
  const outer = boxOf(box);
  const lines = [...box.querySelectorAll<HTMLElement>(WORDS)]
    .map((el) => ({ b: within(boxOf(el), outer), ink: rgb(getComputedStyle(el).color) }))
    .filter((l) => l.b.w > 0);
  const total = lines.reduce((s, l) => s + min(l.b.w, 0.34), 0);
  if (!total) return [];
  return Array.from({ length: GRAINS }, (_, i) => {
    let at = ((i + 0.5) / GRAINS) * total;
    const l = lines.find((o) => (at -= min(o.b.w, 0.34)) <= 0) ?? lines[lines.length - 1];
    return { x: l.b.x + chance(i + 7) * min(l.b.w, 0.34), y: l.b.y + l.b.h * (0.5 + (chance(i + 3) - 0.5) * 0.3), ink: l.ink };
  });
}

/** Points on the near side of the globe, clear of the title; in radii from its middle. */
const SPHERE = (() => {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; out.length < GRAINS; i++) {
    const y = chance(i * 2 + 1);
    const a = chance(i * 2 + 2) * PI;
    const x = cos(a) * sqrt(1 - y * y);
    if (Math.hypot(x / 0.62, y / 0.52) > 1) out.push({ x, y });
  }
  return out;
})();

function drawGrains(g: G, m: number, alpha: number, at: (i: number, q: number) => { x: number; y: number; ink: string; w: number; h: number }) {
  for (let i = 0; i < GRAINS; i++) {
    const q = turnOf(m, chance(i + 40), 0.6);
    const p = at(i, q);
    // Each takes its own way round.
    const swing = sin(q * PI) * (chance(i + 90) - 0.5) * 130;
    g.globalAlpha = alpha;
    g.fillStyle = p.ink;
    g.fillRect(p.x + swing - p.w / 2, p.y + swing * 0.35 - p.h / 2, p.w, p.h);
  }
}

let loose: Grain[] = [];

/** 6. The night draws together into the console: the ticks fall apart and settle as its words. */
const words: Leg = {
  from: ["rates"],
  to: ["stack"],
  span: (vh) => between($("#rates"), $(".cx"), "stack", vh, 0.12, 0.64),
  draw({ g, k }) {
    const from = $("#rates");
    const to = $(".cx");
    const canvas = document.querySelector<HTMLCanvasElement>(".rs-rail");
    const tabs = $(".cx-bar");
    const side = $(".cx-pol");
    if (!from || !to || !canvas || !tabs || !side) return;
    if (!loose.length) loose = readRail(canvas);
    const [a, b] = [nightOf(from), boxOf(to)];
    const m = moved(k);
    const f = shrink(mixBox(a, b, m), 1 - sin(m * PI) * 0.08);
    const round = 12 * ease(m / 0.3);
    const alpha = seen(k);
    const skin = getComputedStyle(to);
    const line = rgb(skin.borderTopColor);
    g.globalAlpha = alpha;
    // The light rises from the foot of the panel, as at dawn.
    const rise = ease((m - 0.26) / 0.6);
    const edge = f.y + mix(1.01, 0, rise) * f.h;
    // Night only above that edge: under the light it would show through while the console fades in.
    if (rise < 1) {
      g.save();
      g.beginPath();
      g.rect(f.x - 1, f.y - 1, f.w + 2, max(0, edge - f.y + 1));
      g.clip();
      drawFrame(g, f, rgb2(getComputedStyle(from).backgroundColor), null, round, round);
      g.restore();
    }
    if (rise > 0) {
      g.save();
      g.beginPath();
      g.rect(f.x - 1, edge, f.w + 2, f.y + f.h - edge + 1);
      g.clip();
      drawFrame(g, f, rgb2(skin.backgroundColor), rgb2(skin.borderTopColor));
      g.restore();
    }

    // The rule itself, until its grains have taken over.
    const spot = place(within(boxOf(canvas), a), f);
    g.globalAlpha = alpha * (1 - ease(m / 0.22));
    if (canvas.width) g.drawImage(canvas, spot.x, spot.y, spot.w, spot.h);

    const tab = within(boxOf(tabs), b);
    const pol = within(boxOf(side), b);
    // A green line rides up on the edge of the light and stays behind under the tabs.
    g.globalAlpha = alpha * ease(rise / 0.06);
    g.fillStyle = tint(LIT, line, ease((rise - 0.8) / 0.2));
    const y = max(edge, f.y + (tab.y + tab.h) * f.h);
    g.fillRect(f.x, y - 1, mix(1, tab.w, ease((m - 0.7) / 0.25)) * f.w, mix(2, 1, ease((rise - 0.8) / 0.2)));
    // The upright line between the log and the policy comes up with it.
    g.fillStyle = tint(line, line, 0);
    if (pol.x > 0.2) g.fillRect(f.x + pol.x * f.w, edge, 1, f.y + f.h - edge);

    const text = readWords(to);
    if (!loose.length || !text.length) return;
    drawGrains(g, m, alpha * ease(m / 0.12) * beforeWords(k), (i, v) => {
      const p = loose[i];
      const e = text[i];
      const y1 = mix(spot.y + p.y * spot.h, f.y + e.y * f.h, v);
      return {
        x: mix(spot.x + p.x * spot.w, f.x + e.x * f.w, v),
        y: y1,
        // Night colours above the edge of the light, the colour of the words below it.
        ink: y1 > edge ? tint(e.ink, e.ink, 0) : tint(p.ink, p.ink, 0),
        w: mix(2, 3.4, v),
        h: mix(4.4, 1.8, v),
      };
    });
  },
};

/** 7. The console bends into the globe, and its words become the providers on it. */
const globe: Leg = {
  from: ["stack"],
  to: ["globe"],
  span: (vh) => between($(".cx"), $(".ln-globe"), "providers", vh, 0.26, 0.6),
  draw({ g, k, dark }) {
    const from = $(".cx");
    const to = $(".ln-globe canvas");
    const tabs = $(".cx-bar");
    const side = $(".cx-pol");
    if (!from || !to || !tabs || !side) return;
    const a = boxOf(from);
    const c = boxOf(to);
    const R = globeRadius(c.w, c.h);
    const b = { x: c.x + c.w / 2 - R, y: c.y + c.h - R, w: R * 2, h: R };
    const m = moved(k);
    const f = mixBox(a, b, m);
    const alpha = seen(k);
    const skin = getComputedStyle(from);
    const line = rgb(skin.borderTopColor);
    const fill = rgb(skin.backgroundColor);
    const rim: Rgb = dark ? [58, 66, 64, 1] : [207, 214, 212, 1];
    const arch = ease((m - 0.1) / 0.9);
    const round = mix(12, min(f.w / 2, f.h), arch);
    g.globalAlpha = alpha;
    // Its floor and the foot of its sides go first, and come back as the ends of the arch.
    const tail = 1 - ease(m / 0.3) + ease((m - 0.65) / 0.35);
    drawArch(g, f, [fill[0], fill[1], fill[2], fill[3] * (1 - ease((m - 0.4) / 0.5))], mixRgb(line, rim, m), round, mix(12, 0, ease(m * 3.4)), tail);
    const go = 1 - ease(m / 0.3);
    if (go > 0) {
      const tab = within(boxOf(tabs), a);
      const pol = within(boxOf(side), a);
      g.globalAlpha = alpha * go;
      g.fillStyle = tint(line, line, 0);
      g.fillRect(f.x, f.y + (tab.y + tab.h) * f.h, tab.w * f.w * go, 1);
      if (pol.x > 0.2) g.fillRect(f.x + pol.x * f.w, f.y + f.h * (1 - go), 1, f.h * go);
    }
    const text = readWords(from);
    if (!text.length) return;
    const pin: Rgb = dark ? [88, 213, 186, 1] : [3, 120, 100, 1];
    drawGrains(g, m, alpha * afterWords(k), (i, v) => {
      const p = SPHERE[i];
      const e = text[i];
      return {
        x: mix(f.x + e.x * f.w, f.x + (0.5 + p.x / 2) * f.w, v),
        y: mix(f.y + e.y * f.h, f.y + (1 - p.y) * f.h, v),
        ink: tint(e.ink, pin, ease((v - 0.3) / 0.5)),
        w: mix(3.4, 2.6, v),
        h: mix(1.8, 2.6, v),
      };
    });
  },
};

/** 8. The globe flattens into the list of questions. */
const questions: Leg = {
  from: ["pins"],
  to: ["faq"],
  // Measured from the first question: opening an answer must not move the end.
  span: (vh) => between($(".ln-globe"), $(".lp-faq-item summary"), "faq", vh, 0.04, 0.36),
  draw({ g, k, dark }) {
    const from = $(".ln-globe canvas");
    const to = $(".lp-faq-list");
    if (!from || !to) return;
    const c = boxOf(from);
    const R = globeRadius(c.w, c.h);
    const a = { x: c.x + c.w / 2 - R, y: c.y + c.h - R, w: R * 2, h: R };
    const b = boxOf(to);
    const m = moved(k);
    const f = mixBox(a, b, m);
    const alpha = seen(k);
    const line = rgb(getComputedStyle(to).borderTopColor);
    const rim: Rgb = dark ? [58, 66, 64, 1] : [207, 214, 212, 1];
    // The arch opens until only its top is left: the line above the first question.
    const flat = ease(m / 0.8);
    const legs = f.h * (1 - ease((m - 0.3) / 0.6));
    g.globalAlpha = alpha;
    drawArch(g, f, [0, 0, 0, 0], mixRgb(rim, line, m), max(0, min(f.w / 2, f.h) * (1 - flat)), 0, 1 - ease(m / 0.3), legs);
    // The other lines come out from under it.
    [...to.children].forEach((el, i, all) => {
      const s = within(boxOf(el), b);
      const grow = ease((m - 0.45 - (i / all.length) * 0.2) / 0.3);
      g.globalAlpha = alpha * grow;
      g.fillStyle = tint(line, line, 0);
      g.fillRect(f.x, f.y + (s.y + s.h) * f.h * grow - 1, f.w, 1);
    });
    const text = readWords(to);
    if (!text.length) return;
    const pin: Rgb = dark ? [88, 213, 186, 1] : [3, 120, 100, 1];
    drawGrains(g, m, alpha * beforeWords(k), (i, v) => {
      const p = SPHERE[i];
      const e = text[i];
      return {
        x: mix(f.x + (0.5 + p.x / 2) * f.w, f.x + e.x * f.w, v),
        y: mix(f.y + (1 - p.y) * f.h, f.y + e.y * f.h, v),
        ink: tint(pin, e.ink, ease((v - 0.4) / 0.5)),
        w: mix(2.6, 3.4, v),
        h: mix(2.6, 1.8, v),
      };
    });
  },
};

const LEGS = [cards, bar, pile, panel, deal, words, globe, questions];

export function Thread() {
  const ref = useRef<HTMLCanvasElement>(null);
  const calm = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    const main = document.getElementById("main");
    if (calm || !canvas || !g || !main) return;
    const html = document.documentElement;
    let raf = 0;
    let last = 0;
    let t = 0;
    let at = window.scrollY; // follows the scroll, so a wheel step does not jump
    let shown = "";
    let drawn = false;

    /** Legs never overlap: the next one waits until the last has landed. */
    const measure = () => {
      const vh = window.innerHeight;
      const bottom = html.scrollHeight - vh - 2; // a tall window never scrolls further
      let free = 0;
      for (const leg of LEGS) {
        const s = leg.span(vh);
        if (s) {
          const end = min(max(s[1], free + 120), bottom);
          leg.at = [min(max(s[0], free), end - 60), end];
        } else leg.at = null;
        if (leg.at) free = leg.at[1];
      }
      loose = [];
    };
    const size = () => {
      const d = min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(canvas.clientWidth * d);
      canvas.height = Math.round(canvas.clientHeight * d);
      g.setTransform(d, 0, 0, d, 0, 0);
      drawn = true; // resizing wiped it, but the next frame must still run once
    };

    const tick = (now: number) => {
      const dt = min(0.05, (now - last) / 1000);
      last = now;
      if (!isPaused()) t += dt;
      const gap = window.scrollY - at;
      // A long jump, such as a link in the nav, goes there at once.
      at = Math.abs(gap) < 0.4 || Math.abs(gap) > window.innerHeight * 1.5 ? window.scrollY : at + gap * (1 - Math.exp(-dt * 16));

      const off = new Set<Part>();
      let flying: Leg | null = null;
      let k = 0;
      for (const leg of LEGS) {
        if (!leg.at) continue;
        const v = clamp((at - leg.at[0]) / (leg.at[1] - leg.at[0]));
        // The cards swap at once: both drawings are the same at that moment.
        const swap = leg === cards ? 0 : SWAP;
        if (v > swap) leg.from.forEach((p) => off.add(p));
        if (v < 1 - swap) leg.to.forEach((p) => off.add(p));
        if (v > 0 && v < 1) {
          flying = leg;
          k = v;
        }
      }
      thread.away = flying === cards ? k : at > 0 ? 1 : 0;
      const names = [...off].join(" ");
      if (names !== shown) {
        shown = names;
        thread.off = off;
        html.dataset.off = names;
      }
      if (drawn) g.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      drawn = !!flying;
      if (flying !== words) loose = []; // another tick may be green next time
      if (flying) {
        g.lineJoin = g.lineCap = "round";
        flying.draw({ g, k, t, dark: html.dataset.theme === "dark" });
        g.globalAlpha = 1;
      }
      raf = flying || at !== window.scrollY ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    thread.lead = LEAD;
    const fit = new ResizeObserver(() => {
      size();
      measure();
      wake();
    });
    fit.observe(canvas);
    fit.observe(main);
    window.addEventListener("scroll", wake, { passive: true });
    return () => {
      fit.disconnect();
      window.removeEventListener("scroll", wake);
      cancelAnimationFrame(raf);
      thread.off = new Set();
      thread.away = thread.lead = 0;
      delete html.dataset.off;
    };
  }, [calm]);

  return <canvas ref={ref} className="th" aria-hidden="true" />;
}
