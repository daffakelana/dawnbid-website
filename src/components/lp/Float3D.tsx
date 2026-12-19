"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// The section renders (coins, batch file, rack) are stills that bob gently
// while they are on screen. Only the hero plays a video. The bob keeps going,
// so each group gets a pause button (WCAG 2.2.2), and reduced motion keeps
// the stills put. Loop3D.tsx, the earlier video version, is kept unused.
export function FloatGroup({
  children,
  className = "",
  ctl = "bottom",
}: {
  children: ReactNode;
  className?: string;
  ctl?: "top" | "bottom";
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [motion, setMotion] = useState(false);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMotion(!mq.matches);
    sync();
    mq.addEventListener("change", sync);
    // Only bob while someone can see it.
    const el = wrap.current;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    if (el) io.observe(el);
    return () => {
      mq.removeEventListener("change", sync);
      io.disconnect();
    };
  }, []);

  const run = motion && inView && !paused;

  return (
    <div ref={wrap} className={`r3g fl3 ${className}${motion ? " can-move" : ""}${run ? " is-run" : ""}`}>
      {children}
      {motion && (
        <button
          type="button"
          className={`hr-ctl r3-ctl is-${ctl}`}
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Play animation" : "Pause animation"}
        >
          {paused ? (
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M5 3.5v9l7.5-4.5z" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <rect x="4" y="3.5" width="2.6" height="9" rx="0.6" fill="currentColor" />
              <rect x="9.4" y="3.5" width="2.6" height="9" rx="0.6" fill="currentColor" />
            </svg>
          )}
        </button>
      )}
    </div>
  );
}

export function FloatStill({ name, alt, className = "" }: { name: string; alt: string; className?: string }) {
  return (
    <div className={`r3 ${className}`}>
      <div className="fl3-bob">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="r3-still is-light" src={`/3d/${name}-still.webp`} width={1200} height={1200} loading="lazy" alt={alt} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="r3-still is-dark" src={`/3d/${name}-dark-still.webp`} width={1200} height={1200} loading="lazy" alt={alt} />
      </div>
    </div>
  );
}
