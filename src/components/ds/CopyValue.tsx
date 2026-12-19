"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A value that copies itself on click, then says so for a moment.
 * `shown` is an optional shorter form for the eye; the copy is always `value`.
 */
export function CopyValue({ value, shown, label, className = "" }: { value: string; shown?: string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (!value) return <span className={`ds-copy is-empty mono ${className}`} aria-hidden="true" />;

  return (
    <button
      type="button"
      className={`ds-copy mono ${className}`}
      onClick={() => {
        navigator.clipboard
          ?.writeText(value)
          .then(() => {
            setDone(true);
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => setDone(false), 1400);
          })
          .catch(() => {});
      }}
      aria-label={`Copy ${label}: ${value}`}
    >
      <span className="ds-copy-v">{shown ?? value}</span>
      <span className="ds-copy-done" aria-live="polite">
        {done ? "Copied" : ""}
      </span>
    </button>
  );
}
