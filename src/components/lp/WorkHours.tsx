"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Spinner } from "./Spinner";
import { useReducedMotion } from "./motion";

// Work that can wait: batch sheets in the order they are due. Each shows one
// of its requests, works on it for a moment and opens the answer. Example
// batches; all of them are due on the hour, before ten.
const JOBS = [
  { by: "05:00", t: "Read invoices", ask: "“Total due 1,240.00 by 30 June”", out: "total: 1240.00" },
  { by: "06:00", t: "Label reviews", ask: "“Arrived late, but it works well”", out: "Mixed" },
  { by: "07:00", t: "Classify tickets", ask: "“My card was charged twice”", out: "Billing" },
  { by: "08:00", t: "Tag products", ask: "“Trail shoe, waterproof, size 42”", out: "Footwear" },
  { by: "09:00", t: "Translate listings", ask: "“Sunny flat near the station”", out: "Piso soleado junto a la estación" },
];

/**
 * The heading stays put while the sheets come up beside it and land on one
 * pile. The large hour under the heading is the one of the front sheet. On
 * phones and without JavaScript each sheet carries its own hour instead.
 */
export function WorkHours({ head }: { head: ReactNode }) {
  const list = useRef<HTMLOListElement>(null);
  const [front, setFront] = useState<number | null>(null);
  const calm = useReducedMotion();

  useEffect(() => {
    const sheets = [...(list.current?.children ?? [])];
    const up = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          // Up: its top edge has passed the middle of the window.
          const isUp = e.isIntersecting || e.boundingClientRect.top <= 0;
          up[isUp ? "add" : "delete"](e.target);
          e.target.toggleAttribute("data-wait", !isUp && !calm);
        }
        setFront(Math.max(0, up.size - 1));
      },
      { rootMargin: "0px 0px -50% 0px" },
    );
    sheets.forEach((s) => io.observe(s));
    return () => {
      io.disconnect();
      sheets.forEach((s) => s.removeAttribute("data-wait"));
    };
  }, [calm]);

  return (
    <div className="wk" data-live={front !== null || undefined} style={{ "--n": JOBS.length - 1 } as CSSProperties}>
      <div className="wk-head">
        {head}
        <div className="wk-due" aria-hidden="true">
          <span>Done by</span>
          <span className="wk-hour">
            <span>0</span>
            <span className="wk-roll" style={{ "--at": front ?? 0 } as CSSProperties}>
              {JOBS.map((j) => (
                <span key={j.by}>{j.by[1]}</span>
              ))}
            </span>
            <span>:00</span>
          </span>
        </div>
      </div>
      <ol ref={list} className="wk-list">
        {JOBS.map((j, i) => (
          <li key={j.by} className="wk-sheet" data-front={i === front || undefined} style={{ "--i": i } as CSSProperties}>
            <svg className="wk-paper" viewBox="0 0 276 348" aria-hidden="true">
              <path className="wk-edge" d="M.5.5H244.5L275.5 31.5V347.5H.5Z" />
              <path className="wk-edge" d="M244.5.5V31.5H275.5" />
              {[0, 1, 2, 3].map((r) => (
                <path key={r} className="wk-line" d={`M22 ${72 + r * 19}h38M74 ${72 + r * 19}h${70 + ((r * 37) % 58)}M218 ${72 + r * 19}h36`} />
              ))}
            </svg>
            <h3 className="wk-t">{j.t}</h3>
            <p className="wk-ask">{j.ask}</p>
            <p className="wk-out">
              <Spinner />
              <span>{j.out}</span>
            </p>
            <p className="wk-by">
              by <time>{j.by}</time>
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
