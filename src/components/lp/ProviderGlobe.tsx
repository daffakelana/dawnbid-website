"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { clamp } from "@/lib/line3d";
import { startStage, useCycle, useReducedMotion } from "./motion";

// GPU providers as a globe of small pins, with the four steps to join around
// it. Each step has a line to its own pin; the step being read sends a ripple
// through the others. The pins are a drawing, not a map of real providers.
const STEPS = [
  { t: "Connect a runner", d: "Outbound connections only." },
  { t: "Pass the benchmark", d: "Format, context and speed." },
  { t: "Post a USDG bond", d: "Freed when the job settles." },
  { t: "Bid", d: "Or post rates and let batches come to you." },
];

/** Above this width the steps stand beside the globe (same number in landing-line.css). */
const WIDE = "(min-width: 1181px)";
/** Where the step pins sit on the rim when the steps are listed below, in radians. */
const RIM = [2.5, 2, 1.14, 0.64];

/** Radius of the globe in a canvas of this size; its middle is on the lower edge. */
export const globeRadius = (w: number, h: number) =>
  window.matchMedia(WIDE).matches ? Math.min(w * 0.31, h * 0.61) : Math.min(w * 0.47, h * 0.93);

type Pin = { x: number; y: number; z: number; pin: boolean };

// Evenly spread points; smooth waves decide which ones are pins and which are dots.
function spread(n: number): Pin[] {
  const out: Pin[] = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const pin =
      Math.sin(x * 3.1 + 1.3) * Math.cos(y * 2.7 - 0.4) + Math.sin(z * 3.7 + x * 1.9) * 0.8 + Math.cos(y * 5 + z * 2) * 0.35 > -0.28;
    if (pin || i % 2) out.push({ x, y, z, pin });
  }
  return out;
}

const INK = {
  light: { rim: "#cfd6d4", dot: "#a9b4b1", stem: "#8fb3aa", head: "#037864", lit: "#00b97c", wire: "#b9c2bf", on: "#037864" },
  dark: { rim: "#3a4240", dot: "#4d5754", stem: "#3f6b61", head: "#58d5ba", lit: "#0cdda0", wire: "#525c59", on: "#58d5ba" },
};

export function ProviderGlobe({ head }: { head: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(true);
  const current = useRef(0);
  const repaint = useRef(() => {});
  const calm = useReducedMotion();
  useCycle(root, 3800, () => setStep((s) => (s + 1) % STEPS.length), auto);
  useEffect(() => {
    current.current = step;
    repaint.current();
  }, [step]);

  useEffect(() => {
    const box = root.current;
    const canvas = box?.querySelector("canvas");
    const title = box?.querySelector<HTMLElement>(".ln-globe-h");
    if (!box || !canvas || !title) return;
    const items = [...box.querySelectorAll<HTMLElement>("li")];
    const names = items.map((li) => li.querySelector("h3 span") as HTMLElement);
    const pins = spread(3600);
    const mq = window.matchMedia(WIDE);
    const paper = getComputedStyle(box);
    let since = 0;
    let reading = -1;
    let low = "";

    const { stop, paint } = startStage(
      canvas,
      ({ g, w, h, t, dark }) => {
        const c = dark ? INK.dark : INK.light;
        const wide = mq.matches;
        const R = globeRadius(w, h);
        const cx = w / 2;
        const cy = h;
        if (reading !== current.current) {
          reading = current.current;
          since = t;
        }

        // The lower two steps stand level with the globe's sides, whatever its size.
        const top = wide ? `${Math.round(h - 0.74 * R - 13)}px` : "";
        if (top !== low) {
          low = top;
          items[1].style.top = items[3].style.top = top;
        }
        const ends = items.map((li, i): [number, number] => {
          if (!wide) return [cx + R * Math.cos(RIM[i]), cy - R * Math.sin(RIM[i])];
          const side = i < 2 ? -1 : 1;
          if (i % 2 === 0) return [cx + side * R * 0.42, cy - R * 0.9075];
          const y = li.offsetTop + 13;
          return [cx + side * Math.sqrt(Math.max(0, R * R - (cy - y) ** 2)), y];
        });
        const from = ends[reading];
        const ripple = (t - since) * R * 0.6;

        g.strokeStyle = c.rim;
        g.lineWidth = 1;
        g.beginPath();
        g.arc(cx, cy, R, Math.PI, 0);
        g.stroke();

        // Starts where the pins are spread evenly over both sides.
        const turn = calm ? 5.76 : 5.5 + t * 0.06;
        const cr = Math.cos(turn);
        const sr = Math.sin(turn);
        const ct = Math.cos(0.42);
        const st = Math.sin(0.42);
        const clearX = title.offsetWidth / 2 + 20;
        const clearY = title.offsetHeight / 2 + 44;
        const titleY = title.offsetTop + title.offsetHeight / 2;

        for (const v of pins) {
          const x = v.x * cr + v.z * sr;
          const z0 = v.z * cr - v.x * sr;
          const y = v.y * ct - z0 * st;
          const z = z0 * ct + v.y * st;
          if (z < 0 || y < 0) continue;
          const bx = cx + x * R;
          const by = cy - y * R;
          // Pins fade out around the title, which stands inside the globe.
          const clear = wide ? clamp((Math.hypot((bx - cx) / clearX, (by - titleY) / clearY) - 1) * 2.4) : 1;
          const a = clamp(z * 1.7 + 0.16) * clear;
          if (a < 0.03) continue;
          if (!v.pin) {
            g.globalAlpha = a * 0.55;
            g.fillStyle = c.dot;
            g.fillRect(bx - 0.6, by - 0.6, 1.2, 1.2);
            continue;
          }
          const away = Math.abs(Math.hypot(bx - from[0], by - from[1]) - ripple);
          const lit = calm ? 0 : clamp(1 - away / 70) * clamp(1.7 - (t - since) * 0.5);
          const reach = 1.02 + lit * 0.035;
          const tx = cx + x * R * reach;
          const ty = cy - y * R * reach - 5 - lit * 3;
          g.globalAlpha = a;
          g.strokeStyle = lit > 0.15 ? c.lit : c.stem;
          g.lineWidth = 0.9;
          g.beginPath();
          g.moveTo(bx, by);
          g.lineTo(tx, ty);
          g.stroke();
          g.fillStyle = lit > 0.15 ? c.lit : c.head;
          g.beginPath();
          g.arc(tx, ty, 1.5 + lit * 1.4, 0, 7);
          g.fill();
        }

        g.globalAlpha = 1;
        const page = paper.getPropertyValue("--bg");
        ends.forEach(([x, y], i) => {
          const on = i === reading;
          g.strokeStyle = on ? c.on : c.wire;
          g.lineWidth = 1;
          if (wide) {
            const li = items[i];
            const ly = li.offsetTop + 13;
            const start = i < 2 ? li.offsetLeft + names[i].offsetWidth + 12 : li.offsetLeft - 12;
            g.beginPath();
            g.moveTo(start, ly);
            g.lineTo(x, ly);
            g.lineTo(x, y);
            g.stroke();
          }
          g.fillStyle = page;
          g.beginPath();
          g.arc(x, y, on ? 7 : 4.5, 0, 7);
          g.fill();
          g.stroke();
          if (!on) return;
          g.fillStyle = c.lit;
          g.beginPath();
          g.arc(x, y, 3.5, 0, 7);
          g.fill();
        });
      },
      { still: calm },
    );
    repaint.current = paint;
    return () => {
      stop();
      items.forEach((li) => li.removeAttribute("style"));
    };
  }, [calm]);

  return (
    <div className="ln-globe" ref={root}>
      <canvas aria-hidden="true" />
      <div className="ln-globe-h">{head}</div>
      <ol>
        {STEPS.map((s, i) => (
          <li
            key={s.t}
            data-on={i === step || undefined}
            onPointerEnter={(e) => {
              if (e.pointerType !== "mouse") return;
              setAuto(false);
              setStep(i);
            }}
          >
            <h3>
              <span>{s.t}</span>
            </h3>
            <p>{s.d}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
