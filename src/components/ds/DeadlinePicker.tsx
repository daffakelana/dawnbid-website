"use client";

import { useRef, useState, type KeyboardEvent } from "react";

const OPTIONS = ["1 h", "6 h", "24 h"];

/** The segmented control from the auction section: a radio group with arrow keys. */
export function DeadlinePicker() {
  const [i, setI] = useState(1);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKey(e: KeyboardEvent) {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + OPTIONS.length) % OPTIONS.length;
    setI(next);
    refs.current[next]?.focus();
  }

  return (
    <div className="seg" role="radiogroup" aria-label="Deadline" onKeyDown={onKey}>
      {OPTIONS.map((o, n) => (
        <button
          key={o}
          ref={(el) => {
            refs.current[n] = el;
          }}
          type="button"
          role="radio"
          aria-checked={i === n}
          tabIndex={i === n ? 0 : -1}
          onClick={() => setI(n)}
        >
          {o}
        </button>
      ))}
    </div>
  );
}
