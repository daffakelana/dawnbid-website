"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Marks its wrapper with data-in once it scrolls into view, so CSS can play
 * that block's motion once. Without JS or with reduced motion the end state shows.
 */
export function Reveal({
  children,
  className = "",
  as: Tag = "div",
  threshold = 0.3,
  replay = false,
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section";
  threshold?: number;
  /** Play again each time the block comes back into view (for looping diagrams). */
  replay?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"idle" | "wait" | "in">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      setState("in");
      return;
    }
    setState("wait");
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.some((e) => e.isIntersecting);
        if (seen) {
          setState("in");
          if (!replay) io.disconnect();
        } else if (replay) {
          setState("wait");
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, replay]);

  return (
    <Tag ref={ref} className={className} data-reveal={state}>
      {children}
    </Tag>
  );
}
