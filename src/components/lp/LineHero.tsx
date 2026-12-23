"use client";

import { useEffect, useRef } from "react";
import { GPU, RAMP, camera, clamp, drawGpu, ease, mix, placed, skinFor, span } from "@/lib/line3d";
import {
  GPU_IN,
  SLOT,
  TOWER,
  TOWERS,
  clipAbove,
  drawGround,
  drawPile,
  drawRoute,
  drawSheet,
  drawTower,
  drawVault,
  gpuAt,
  sized,
} from "@/lib/lineAuction";
import { startStage, togglePaused, usePaused, useReducedMotion } from "./motion";
import { isOff, thread } from "./handover";

// The opening picture: the site's first illustration, drawn again in thin
// lines. Work drops into the vault, goes out to three providers' servers, and
// each one lifts its GPU out to bid (A, C, then B). B is the cheapest one on
// time, so its server and the coins fill with the logo greens. The labels are
// real text, moved along with the drawing. On scroll the GPUs leave from here
// (Thread.tsx).
const BIDS = [
  { id: "A", price: "1.890", verdict: "Costs more" },
  { id: "B", price: "1.575", verdict: "Wins" },
  { id: "C", price: "1.260", verdict: "Too late" },
];
const WINNER = 1;
const BUILD = 1.3; // seconds in which the servers are put together, once
const LOOP = 10.5;
/** How far a GPU comes out to bid. */
const OUT = 0.94;

const VAULT_AT = [-1.75, 0, 0.72] as const;
const COINS_AT = [-0.13, 0, 1.72] as const;
const COINS = 9;
/** From the vault to the servers, over the plate. */
const ROUTES = [
  [[-1.3, 0.3], [-0.5, 0.3], [-0.5, -1.34]],
  [[-1.3, 0.3], [1.1, 0.3], [1.1, -0.8]],
  [[-1.3, 0.3], [1.5, 0.3]],
] as const;

export function LineHero() {
  const root = useRef<HTMLDivElement>(null);
  const calm = useReducedMotion();

  useEffect(() => {
    const el = root.current;
    const canvas = el?.querySelector("canvas");
    if (!el || !canvas) return;
    const labels = [...el.querySelectorAll<HTMLElement>(".ln-tag")];
    const focus = [0, 1, 0]; // how far each provider has stepped up to bid, 0 to 1
    if (!calm) focus.fill(0);
    let reading = -2;

    // The plate leans a little towards the pointer.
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
        const skin = skinFor(dark);
        const q = Math.max(0, t - BUILD) % LOOP;
        const now = calm ? WINNER : q < 1.6 ? -1 : q < 3 ? 0 : q < 4.4 ? 2 : WINNER;
        const end = 1 - span(q, LOOP - 0.7, LOOP - 0.1);
        const fill = calm ? 1 : clamp((q - 4.6) / 1.1) * end;
        const paid = calm ? 1 : clamp((q - 5.4) / 0.9) * end;
        const sent = calm ? 1 : span(q, 0.9, 1.9) * end;

        // Room for the labels above the plate, which is 7.2 wide and 4.85 tall in this view.
        const over = w < 480 ? 62 : 78;
        const scale = Math.min(w / 7.3, (h - over - 8) / 4.85);
        const yaw = Math.PI / 4 + lean.x * 0.12;
        const pitch = 0.615 + lean.y * 0.08;
        const cam = camera({ yaw, pitch, scale, x: w / 2, y: over + (h - over - 4.85 * scale) / 2 + 2.72 * scale });
        if (now !== reading) {
          reading = now;
          labels.forEach((l, i) => l.classList.toggle("is-on", i === now));
        }
        const gone = isOff("hero"); // the GPUs are on their way to the ring
        const named = (calm ? 1 : span(t, 0.9, 1.4)) * (1 - clamp(thread.away * 6));

        drawGround(g, cam, skin);
        const dot = Math.max(1.8, scale * 0.045);
        const gap = dot * 2.7; // the same for all, so the dots of shared stretches fall on each other
        const flow = calm ? 0 : t * 1.6;
        ROUTES.forEach((r, i) => i !== WINNER && drawRoute(g, cam, r, sent, i === now ? skin.edge : skin.det, dot, gap, flow));
        drawRoute(g, cam, ROUTES[WINNER], sent, skin.det, dot, gap, flow);
        drawRoute(g, cam, ROUTES[WINNER], fill, dark ? RAMP[2] : RAMP[0], dot * 1.25, gap, flow);

        // B stands at the back, so it comes first.
        for (const i of [1, 0, 2]) {
          focus[i] += ((i === now ? 1 : 0) - focus[i]) * (calm ? 1 : 0.085);
          const built = calm ? 4 : clamp((t - i * 0.14) / 0.9) * 4;
          const seen = mix(0.62, 1, Math.max(focus[i], now < 0 ? 0.6 : 0));
          drawTower(g, cam, TOWERS[i], { skin, alpha: seen, built, fill: i === WINNER ? fill : 0, lamp: focus[i] });
          const out = focus[i] * OUT;
          const at = gpuAt(i, out);
          if (!gone && out > 0.02) {
            g.save();
            clipAbove(g, placed(cam, TOWERS[i]), TOWER.H, SLOT.X, SLOT.Z);
            drawGpu(g, sized(cam, at, GPU_IN), { skin, ry: -Math.PI / 2, spin: t * 1.6 });
            g.restore();
          }
          // Above the far corner of the server, or above its GPU once that is higher.
          const [x, y, z] = TOWERS[i];
          const middle = cam([x, y + TOWER.H, z]);
          const corner = cam([x + TOWER.X / 2, y + TOWER.H, z - TOWER.Z / 2]);
          const top = cam([x, at[1] + GPU.H * GPU_IN, z - SLOT.Z]);
          labels[i].style.transform = `translate(-50%, -100%) translate(${middle[0].toFixed(1)}px, ${(Math.min(corner[1], top[1]) - 8).toFixed(1)}px)`;
          labels[i].style.opacity = named.toFixed(3);
        }

        const fallen = calm ? COINS : ease((t - 0.4) / 1.1) * COINS;
        drawPile(g, cam, COINS_AT, COINS, { skin, shown: fallen, fill: paid });
        const drop = calm ? 1 : span(q, 0.1, 1.5);
        drawVault(g, cam, VAULT_AT, { skin, turn: drop * Math.PI * 1.34, lit: calm ? 1 : drop * end, alpha: calm ? 1 : span(t, 0.1, 0.7) });
        if (calm) drawSheet(g, cam, VAULT_AT, -0.24, { skin, alpha: 1 });
        else if (t > BUILD)
          for (let n = 0; n < 3; n++) {
            const v = clamp((q - n * 0.38) / 0.85);
            if (v < 1) drawSheet(g, cam, VAULT_AT, mix(1.15, -0.64, v * v), { skin, alpha: clamp(v * 5) });
          }

        thread.hero = { cam, yaw, pitch, scale, spin: t * 1.6, out: focus.map((f) => f * OUT) };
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
        aria-label="A drawing in thin lines: sheets of work drop into a vault that is linked to three servers, one per bid. The middle one, Provider B, is filled with green because it wins, and so is the stack of coins."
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
