"use client";

import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";

// What every moving block on the landing page shares: one pause switch (the
// button in the hero, WCAG 2.2.2), the reduced motion setting, and a canvas
// that only draws while someone can see it.

/* ---------- One pause switch ---------- */

let paused = false;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export function togglePaused() {
  paused = !paused;
  // CSS animations stop with the drawings (landing-scenes.css).
  document.documentElement.toggleAttribute("data-held", paused);
  listeners.forEach((fn) => fn());
}

export const isPaused = () => paused;

export function usePaused() {
  return useSyncExternalStore(subscribe, isPaused, () => false);
}

/* ---------- Reduced motion ---------- */

const REDUCE = "(prefers-reduced-motion: reduce)";
const subscribeReduce = (fn: () => void) => {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener("change", fn);
  return () => mq.removeEventListener("change", fn);
};

export function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReduce,
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}

/* ---------- Canvas ---------- */

export type Frame = {
  g: CanvasRenderingContext2D;
  /** Size in CSS pixels. */
  w: number;
  h: number;
  /** Seconds of motion so far; it stands still while paused or off screen. */
  t: number;
  dark: boolean;
};

const readDark = () => document.documentElement.dataset.theme === "dark";

type StageOptions = {
  /** Draw the end state once instead of moving (reduced motion). */
  still?: boolean;
  /** For scenes that follow the scroll: they keep drawing while paused and read isPaused() themselves. */
  ownPause?: boolean;
  /** How much of the canvas must be on screen before the clock starts, for scenes that tell a story. */
  threshold?: number;
  /** While this says yes the clock and the picture stand still, for scenes whose object is still on its way (handover.ts). */
  hold?: () => boolean;
  /** While this says yes the last picture stays as it is, for scenes that stand still between two moves. */
  rest?: () => boolean;
};

/**
 * Keeps a canvas at its CSS size and calls draw() once per frame while it is
 * on screen. The returned paint() redraws once, for a change made while
 * nothing moves.
 */
export function startStage(
  canvas: HTMLCanvasElement,
  draw: (f: Frame) => void,
  { still = false, ownPause = false, threshold = 0, hold, rest }: StageOptions = {},
) {
  const g = canvas.getContext("2d");
  if (!g) return { stop() {}, paint() {} };
  let w = 0;
  let h = 0;
  let raf = 0;
  let visible = false;
  let last = 0;
  let t = still ? 99 : 0;
  let dark = readDark();

  const paint = () => {
    if (!w || !h) return;
    g.clearRect(0, 0, w, h);
    g.lineJoin = g.lineCap = "round";
    draw({ g, w, h, t, dark });
  };
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    // The first visit opens with a short intro over the page; wait for it.
    const held = hold?.();
    if (document.documentElement.dataset.intro !== "on" && !held) t += Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!held && !rest?.()) paint();
  };
  const sync = () => {
    const run = visible && !still && (ownPause || !paused);
    if (run && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    // A scene that is held before it ever played shows its end (isPaused() at t = 0).
    if (paused && t === 0) paint();
  };

  const size = new ResizeObserver(() => {
    const d = Math.min(2, window.devicePixelRatio || 1);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    g.setTransform(d, 0, 0, d, 0, 0);
    paint();
  });
  const view = new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting && e.intersectionRatio >= threshold;
      sync();
    },
    threshold ? { threshold: [0, threshold] } : { rootMargin: "60px" },
  );
  const theme = new MutationObserver(() => {
    const next = readDark();
    if (next === dark) return;
    dark = next;
    paint();
  });

  size.observe(canvas);
  view.observe(canvas);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const off = subscribe(sync);
  const stop = () => {
    size.disconnect();
    view.disconnect();
    theme.disconnect();
    off();
    cancelAnimationFrame(raf);
  };
  return { stop, paint };
}

/* ---------- Steps on a timer ---------- */

/**
 * Calls step() every `ms` while the element is on screen. Turn `on` off once
 * the visitor has made a choice, so the page never changes it back.
 */
export function useCycle(ref: RefObject<HTMLElement | null>, ms: number, step: () => void, on: boolean) {
  const held = usePaused();
  const calm = useReducedMotion();
  const run = on && !held && !calm;
  const latest = useRef(step);
  useEffect(() => {
    latest.current = step;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || !run) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        clearInterval(timer);
        if (e.isIntersecting) timer = setInterval(() => latest.current(), ms);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearInterval(timer);
    };
  }, [ref, ms, run]);
}
