"use client";

import { useEffect, useRef } from "react";
import { CARD, camera, clamp, drawCard, ease, mix, placed, skinFor } from "@/lib/line3d";
import { startStage, togglePaused, usePaused, useReducedMotion } from "./motion";
import { isOff, thread } from "./handover";

// The opening picture: the whitepaper's three bids as three graphics cards
// drawn in thin lines. Each bid is read in turn (A, C, then B); B is the
// cheapest one on time, so its side fills with the logo greens. The labels are
// real text, moved along with the drawing.
const BIDS = [
  { id: "A", price: "1.890", verdict: "Costs more" },
  { id: "B", price: "1.575", verdict: "Wins" },
  { id: "C", price: "1.260", verdict: "Too late" },
];
const WINNER = 1;
const LOOP = 10.5; // seconds

export function LineHero() {
  const root = useRef<HTMLDivElement>(null);
  const calm = useReducedMotion();

  useEffect(() => {
    const el = root.current;
    const canvas = el?.querySelector("canvas");
    if (!el || !canvas) return;
    const labels = [...el.querySelectorAll<HTMLElement>(".ln-tag")];
    const focus = [0, 1, 0]; // how far each card has stepped forward, 0 to 1
    let reading = -1;

    // The cards lean a little towards the pointer.
    const area = el.closest<HTMLElement>(".lp-open") ?? el;
    const aim = { x: 0, y: 0 };
    const lean = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      aim.x = e.clientX / window.innerWidth - 0.5;
      aim.y = e.clientY / window.innerHeight - 0.5;
    };
    const follow = !calm && window.matchMedia("(hover: hover)").matches;
    if (follow) area.addEventListener("pointermove", onMove);

    const { stop } = startStage(
      canvas,
      ({ g, w, h, t, dark }) => {
        lean.x += (aim.x - lean.x) * 0.06;
        lean.y += (aim.y - lean.y) * 0.06;
        const q = t % LOOP;
        const now = calm ? WINNER : q < 2.1 ? 0 : q < 4.2 ? 2 : WINNER;
        const fill = calm ? 1 : ease((q - 4.3) / 1.2) * (1 - ease((q - 9.9) / 0.6));
        const opened = calm ? 1 : 1 - (1 - clamp(t / 1.6)) ** 3;
        const scale = Math.min(w * 0.212, h * 0.248);
        const yaw = 0.6 + lean.x * 0.16;
        const pitch = 0.5 + lean.y * 0.1;
        const cam = camera({
          yaw,
          pitch,
          scale,
          x: w * 0.385,
          // The stack hangs a little below its own middle.
          y: h * 0.5 - scale * 0.1,
        });
        const gap = mix(0.42, w < 480 ? 1.42 : 1.14, opened);
        if (now !== reading) {
          reading = now;
          labels.forEach((l, i) => l.classList.toggle("is-on", i === now));
        }
        const gone = isOff("hero"); // the cards are on their way to the ring
        // The labels wait until the cards are far enough apart for them.
        const named = clamp((opened - 0.7) / 0.3) * (1 - clamp(thread.away * 6));
        const poses: NonNullable<typeof thread.hero>["cards"] = [];
        // Bottom card first, so the ones above cover it.
        for (let i = 2; i >= 0; i--) {
          focus[i] += ((i === now ? 1 : 0) - focus[i]) * (calm ? 1 : 0.09);
          const f = focus[i];
          const pos = [-f * 0.2, (1 - i) * gap + (calm ? 0 : Math.sin(t * 0.8 + i * 1.5) * 0.03), f * 0.06] as const;
          const won = i === WINNER ? fill : 0;
          poses[i] = { pos, fill: won, alpha: mix(0.5, 1, f) };
          if (!gone) drawCard(g, cam, {
            skin: skinFor(dark),
            pos,
            alpha: mix(0.5, 1, f),
            fill: won,
            spin: t * (won > 0.2 ? 2.6 : 0.5),
            shift: t * 0.9,
          });

          const corner = placed(cam, pos)([CARD.L, -0.02, CARD.W - 0.17]);
          const lx = w * 0.77;
          g.globalAlpha = named;
          g.strokeStyle = g.fillStyle = won > 0.4 ? (dark ? "#58d5ba" : "#037864") : dark ? "#7f8a87" : "#8d9693";
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(corner[0] + 5, corner[1]);
          g.lineTo(lx - 9, corner[1]);
          g.stroke();
          g.beginPath();
          g.arc(corner[0] + 3, corner[1], 2.2, 0, 7);
          g.fill();
          g.globalAlpha = 1;
          labels[i].style.transform = `translate(${lx.toFixed(1)}px, ${(corner[1] - 13).toFixed(1)}px)`;
          labels[i].style.opacity = named.toFixed(3);
        }
        thread.hero = { cam, yaw, pitch, scale, spin: t * 0.5, shift: t * 0.9, cards: poses };
      },
      { still: calm },
    );
    return () => {
      stop();
      area.removeEventListener("pointermove", onMove);
    };
  }, [calm]);

  return (
    <div className="ln-hero" ref={root}>
      <canvas
        role="img"
        aria-label="Three graphics cards drawn in thin lines, one per bid. The middle one, Provider B, is filled with green because it wins."
      />
      {BIDS.map((b) => (
        <div key={b.id} className={`ln-tag is-${b.id.toLowerCase()}`}>
          <p>Provider {b.id}</p>
          <p className="ln-tag-p num">{b.price}</p>
          <p className="ln-tag-v">{b.verdict}</p>
        </div>
      ))}
      <p className="ln-cap">Example bids in USDG</p>
      {!calm && <PauseMotion />}
    </div>
  );
}

/** Holds every moving drawing on the page, not only the hero. */
function PauseMotion() {
  const paused = usePaused();
  return (
    <button
      type="button"
      className="hr-ctl"
      onClick={togglePaused}
      aria-label={paused ? "Play the animations on this page" : "Pause the animations on this page"}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
        {paused ? (
          <path d="M5 3.5v9l7.5-4.5z" />
        ) : (
          <>
            <rect x="4" y="3.5" width="2.6" height="9" rx="0.6" />
            <rect x="9.4" y="3.5" width="2.6" height="9" rx="0.6" />
          </>
        )}
      </svg>
    </button>
  );
}
