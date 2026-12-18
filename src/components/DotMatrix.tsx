"use client";

import { useEffect, useRef } from "react";

// Hero background: an LED-style dot matrix. Each column has a lit top that is
// brightest at the crest and fades row by row underneath, like a price or load
// chart drawn on a dot display. Columns are high at the edges and low in the
// middle, so the crests form a valley and the headline sits where the sun
// would rise. Crests drift slowly and move in whole rows (no smooth tweening),
// which keeps the display feel. Static under reduced motion.
const GAP = 18;
const R = 2.2;
const FADE = 7; // lit rows under each crest
const FPS = 10;
const IDLE = 0.55; // opacity multiplier for dots that are not lit

export function DotMatrix() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let cols = 0;
    let rows = 0;
    let raf = 0;
    let last = 0;
    const t0 = performance.now();

    const read = () => {
      const cs = getComputedStyle(document.documentElement);
      return {
        dot: cs.getPropertyValue("--dot").trim() || "rgba(255,255,255,0.08)",
        a: cs.getPropertyValue("--pink").trim() || "#ff2e7e",
        b: cs.getPropertyValue("--pink-2").trim() || "#ff5c9b",
      };
    };
    let pal = read();

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas!.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.floor(w / GAP);
      rows = Math.floor(h / GAP);
      draw(performance.now());
    }

    // Row index of the crest for column x at time t.
    function crest(x: number, t: number) {
      const u = cols > 1 ? x / (cols - 1) : 0.5; // 0..1 across
      const edge = Math.pow(Math.abs(u - 0.5) * 2, 3); // 0 centre, 1 edges
      const narrow = w < 700;
      const low = rows * (narrow ? 0.9 : 0.78); // centre crest, near the bottom
      const high = rows * (narrow ? 0.62 : 0.24); // edge crest, near the top
      const base = low + (high - low) * edge;
      const wave =
        2.2 * Math.sin(x * 0.42 + t * 0.0009) +
        1.4 * Math.sin(x * 0.17 - t * 0.0006) +
        0.8 * Math.sin(x * 1.3 + t * 0.0013);
      return Math.round(base + wave * (0.4 + edge));
    }

    function draw(now: number) {
      const t = reduce ? 0 : now - t0;
      ctx!.clearRect(0, 0, w, h);
      const ox = (w - (cols - 1) * GAP) / 2;
      const oy = (h - (rows - 1) * GAP) / 2;
      for (let x = 0; x < cols; x++) {
        const top = crest(x, t);
        const color = x < cols / 2 ? pal.a : pal.b;
        const idleEdge = Math.min(1, Math.abs((cols > 1 ? x / (cols - 1) : 0.5) - 0.5) * 2.4);
        for (let y = 0; y < rows; y++) {
          const px = ox + x * GAP;
          const py = oy + y * GAP;
          const d = y - top;
          if (d >= 0 && d < FADE) {
            ctx!.globalAlpha = d === 0 ? 1 : Math.max(0.1, 0.78 - d * 0.12);
            ctx!.fillStyle = color;
          } else {
            // Idle dots stay faint, and fainter still behind the headline.
            ctx!.globalAlpha = IDLE * (0.35 + 0.65 * idleEdge);
            ctx!.fillStyle = pal.dot;
          }
          ctx!.beginPath();
          ctx!.arc(px, py, R, 0, Math.PI * 2);
          ctx!.fill();
        }
      }
      ctx!.globalAlpha = 1;
    }

    function tick(now: number) {
      if (now - last >= 1000 / FPS) {
        last = now;
        draw(now);
      }
      raf = requestAnimationFrame(tick);
    }

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const mo = new MutationObserver(() => {
      pal = read();
      draw(performance.now());
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting && !reduce) raf = requestAnimationFrame(tick);
    });
    io.observe(canvas);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={ref} className="dot-matrix" aria-hidden="true" />;
}
