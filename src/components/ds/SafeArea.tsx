"use client";

import { useState, type ReactNode } from "react";

/** Wraps banner mock-ups, with a caption and a button that shows their safe areas. */
export function SafeArea({ children, caption }: { children: ReactNode; caption: ReactNode }) {
  const [on, setOn] = useState(false);
  return (
    <div className="ds-safe" data-safe={on || undefined}>
      {children}
      <div className="ds-safe-foot">
        <p className="ds-cap">{caption}</p>
        <button type="button" className="lp-btn lp-btn-sm" aria-pressed={on} onClick={() => setOn((v) => !v)}>
          <span className="ds-safe-box" aria-hidden="true" />
          Safe area
        </button>
      </div>
    </div>
  );
}
