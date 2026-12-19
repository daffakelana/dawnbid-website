"use client";

import { useState } from "react";

const TRACKS = [
  { k: "Dawnbid ease", v: "cubic-bezier(0.23, 1, 0.32, 1)", ease: "var(--lp-ease)" },
  { k: "Linear", v: "linear", ease: "linear" },
];

/** The house curve next to a linear one, same 500 ms, so the difference shows. */
export function MotionDemo() {
  const [run, setRun] = useState(false);

  function play() {
    setRun(false);
    // Two frames: one to paint the start, one to start the move.
    requestAnimationFrame(() => requestAnimationFrame(() => setRun(true)));
  }

  return (
    <div className={`ds-mo${run ? " is-run" : ""}`}>
      <svg className="ds-mo-curve" viewBox="-12 -12 224 224" role="img" aria-label="The Dawnbid easing curve rises fast and settles slowly, above a straight linear line.">
        <path d="M0 200 H200 M0 200 V0" className="ds-mo-axis" />
        <path d="M0 200 L200 0" className="ds-mo-lin" />
        <path d="M0 200 L46 0 M200 0 L64 0" className="ds-mo-handle" />
        <path d="M0 200 C46 0 64 0 200 0" className="ds-mo-ease" pathLength={1} />
        <circle cx="46" cy="0" r="4" className="ds-mo-pt" />
        <circle cx="64" cy="0" r="4" className="ds-mo-pt" />
      </svg>
      <div className="ds-mo-side">
        {TRACKS.map((t) => (
          <div key={t.k} className="ds-mo-row">
            <p className="ds-mo-k">
              {t.k} <code className="dim">{t.v}</code>
            </p>
            <div className="ds-mo-track">
              <span className="ds-mo-dot" style={{ transitionTimingFunction: t.ease }} />
            </div>
          </div>
        ))}
        <button type="button" className="lp-btn lp-btn-sm ds-mo-play" onClick={play}>
          {run ? "Play again" : "Play"}
        </button>
      </div>
    </div>
  );
}
