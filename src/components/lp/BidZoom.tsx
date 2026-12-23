"use client";

import { useEffect, useRef } from "react";
import { GPU, camera, clamp, drawGpu, ease, mix, placed, skinFor, span } from "@/lib/line3d";
import { isPaused, startStage, useReducedMotion } from "./motion";
import { isOff, thread } from "./handover";

// One auction, told by scrolling. The page holds while the camera pulls back
// from a ring of cards, three of them bid, the winner fills with green, and
// the camera goes into that green until it covers the screen; the auction
// section below continues on the same colour. Scrolling up plays it backwards.
// Reduced motion and no JavaScript: a still picture with the three lines under it.
const LINES = [
  { t: "Your batch goes out to bid.", d: "Due 07:00, for 2.000 USDG at most." },
  { t: "Three GPU providers answer." },
  { t: "Provider B takes the job.", d: "C was cheaper, but late." },
];
const BIDS = [
  { id: "A", price: "1.890", done: "02:15" },
  { id: "B", price: "1.575", done: "05:10" },
  { id: "C", price: "1.260", done: "08:00" },
];
// When each line comes in and leaves, as parts of the scroll.
const TIMES = [
  [-0.2, -0.1, 0.32, 0.37],
  [0.39, 0.46, 0.56, 0.61],
  [0.63, 0.7, 0.8, 0.86],
] as const;

const COUNT = 10;
const RADIUS = 5.3;
/** Which bid the card at ring position i carries; -1 for the others. */
const bidAt = (i: number) => (i === COUNT - 1 ? 0 : i === 0 ? 1 : i === 1 ? 2 : -1);
const WINNER = 1;

/** The ring turns half way round before the bids come in: A, B and C start at the back, where Thread.tsx brings them. */
const TURN = 2.7;
/** Camera and cards at one point of the scroll. */
export function ringAt(p: number, sway: number, w: number, h: number) {
  const small = w < 700;
  const pulled = 1 - (1 - clamp(p / 0.3)) ** 3;
  const z = clamp((p - 0.8) / 0.2);
  const dive = z * z * (3 - 2 * z);
  const bid = span(p, 0.36, 0.5);
  const won = span(p, 0.6, 0.7);
  const turn = mix(TURN, 0, ease(p / 0.55)) + Math.sin(sway * 0.35) * 0.05 * (1 - span(p, 0.5, 0.6));
  const lift = bid * 0.7;
  const fit = (small ? w * 0.56 : Math.min(w * 0.35, h * 0.55)) / RADIUS;
  // Enough zoom for the winner's face to be four times as tall as the window.
  const full = (4 * h) / (2 * GPU.H * fit);
  const to = ease(z * 2.4); // the camera's aim moves from the ring to the winner's middle fan
  const tilt = mix(small ? 0.8 : 0.58, small ? 0.7 : 0.5, won);
  const pitch = mix(tilt, 0.2, dive);
  const scale = fit * (small ? 1.75 : 1.8) ** (1 - pulled) * full ** dive;
  const cam = camera({
    pitch,
    scale,
    x: w / 2,
    y: h * mix(small ? 0.5 : 0.45, 0.5, to),
    f: DEPTH,
    at: [0, lift * to, (RADIUS + GPU.D) * to],
  });
  const cards = Array.from({ length: COUNT }, (_, i) => {
    const a = turn + (i / COUNT) * Math.PI * 2;
    const k = bidAt(i);
    const up = k < 0 ? 0 : lift * (k === WINNER ? 1 : 1 - won);
    const pos = [Math.sin(a) * RADIUS, up, Math.cos(a) * RADIUS] as const;
    return { a, k, pos, depth: cam(pos)[2] };
  });
  return { small, z, bid, won, pitch, scale, cam, cards };
}
/** Distance of the eye, for the perspective. */
export const DEPTH = 17;

export function BidZoom() {
  const root = useRef<HTMLElement>(null);
  const calm = useReducedMotion();

  useEffect(() => {
    const el = root.current;
    const canvas = el?.querySelector("canvas");
    const cover = el?.querySelector<HTMLElement>(".ln-zoom-cover");
    if (!el || !canvas || !cover) return;
    const lines = [...el.querySelectorAll<HTMLElement>(".ln-zoom-t")];
    const tags = [...el.querySelectorAll<HTMLElement>(".ln-zoom-tag")];

    let want = 0; // where the scroll is, 0 to 1
    const read = () => {
      const r = el.getBoundingClientRect();
      want = clamp(-r.top / Math.max(1, r.height - window.innerHeight));
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);

    let p = want; // follows `want`, so a wheel step does not jump
    let sway = 0; // seconds of idle motion
    let last = 0;

    const { stop } = startStage(
      canvas,
      ({ g, w, h, t, dark }) => {
        if (calm) p = 0.74;
        else {
          p += (want - p) * 0.13;
          if (!isPaused()) sway += t - last;
        }
        last = t;

        thread.ring = { p, sway };
        const { small, z, bid, won, cam, cards } = ringAt(p, sway, w, h);
        cards.sort((m, n) => n.depth - m.depth);
        const waiting = isOff("ring"); // the three bidders are still on their way from the opening

        for (const c of cards) {
          if (waiting && c.k >= 0) continue;
          const isWinner = c.k === WINNER;
          const shown = c.k < 0 ? mix(1, 0.3, bid) : isWinner ? 1 : mix(1, 0.3, won);
          drawGpu(g, cam, {
            skin: skinFor(dark),
            pos: c.pos,
            ry: c.a,
            alpha: shown * (isWinner ? 1 : 1 - span(z, 0.1, 0.45)),
            fill: isWinner ? won : 0,
            spin: sway * (isWinner && won > 0.3 ? 3 : 0.9),
            shift: sway * 0.8,
          });
          if (c.k < 0) continue;
          const at = placed(cam, c.pos, c.a)([0, -GPU.H - 0.28, GPU.D]);
          const edge = small ? 38 : 0;
          const x = clamp(at[0], edge, w - edge);
          const y = at[1] + (small && !isWinner ? 34 : 6);
          tags[c.k].style.transform = `translate(-50%, 0) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          tags[c.k].style.opacity = String(span(p, 0.42, 0.5) * (isWinner ? 1 : 1 - won) * (1 - span(z, 0, 0.2)));
        }

        // Until the section is in place its upper edge is in sight, so the ring fades out towards it.
        const soft = calm ? 0 : 1 - span(p, 0, 0.04);
        if (soft > 0) {
          const veil = g.createLinearGradient(0, 0, 0, 110);
          veil.addColorStop(0, `rgba(0,0,0,${soft})`);
          veil.addColorStop(1, "rgba(0,0,0,0)");
          g.globalCompositeOperation = "destination-out";
          g.fillStyle = veil;
          g.fillRect(0, 0, w, 110);
          g.globalCompositeOperation = "source-over";
        }

        if (calm) return;
        lines.forEach((l, i) => {
          const [a, b, c, d] = TIMES[i];
          const inn = span(p, a, b);
          const out = span(p, c, d);
          const o = inn * (1 - out);
          l.style.opacity = String(o);
          l.style.transform = `translateY(${((1 - inn) * 26 - out * 26).toFixed(1)}px) scale(${(1 + (1 - inn) * 0.08).toFixed(3)})`;
        });
        cover.style.opacity = String(span(z, 0.62, 0.94));
      },
      { still: calm, ownPause: true },
    );

    return () => {
      stop();
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
      for (const e of [...lines, ...tags, cover]) e.removeAttribute("style");
    };
  }, [calm]);

  return (
    <section id="zoom" ref={root} className="ln-zoom" aria-label="How one auction runs">
      <div className="ln-zoom-in">
        <canvas aria-hidden="true" />
        {LINES.map((l) => (
          <div key={l.t} className="ln-zoom-t">
            <h2 className="lp-h2">{l.t}</h2>
            {l.d && <p>{l.d}</p>}
          </div>
        ))}
        {BIDS.map((b) => (
          <p key={b.id} className="ln-zoom-tag" aria-hidden="true">
            <b className="num">{b.price}</b>
            {b.id}, {b.done}
          </p>
        ))}
        <div className="ln-zoom-cover" aria-hidden="true" />
      </div>
    </section>
  );
}
