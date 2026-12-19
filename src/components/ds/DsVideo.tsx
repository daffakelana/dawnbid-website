"use client";

import { useEffect, useRef, useState } from "react";

/**
 * One hero render on its own ground. Same rules as the landing hero: loops
 * only while on screen, has a pause button, and shows the still frame for
 * reduced motion and Safari (which draws VP9 alpha on black).
 */
export function DsVideo({ src, still, alt }: { src: string; still: string; alt: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [canPlay, setCanPlay] = useState(false);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    const safari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setCanPlay(!safari && !reduce);
    const el = wrap.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v || !canPlay) return;
    if (paused || !inView) {
      v.pause();
      return;
    }
    v.play()
      .then(() => setLive(true))
      .catch(() => setLive(false));
  }, [canPlay, inView, paused]);

  return (
    <div ref={wrap} className={`ds-vid${live ? " is-live" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="ds-vid-still" src={still} width={1200} height={1200} alt={alt} loading="lazy" />
      {canPlay && (
        <video ref={video} src={src} muted loop playsInline preload="metadata" aria-hidden="true" tabIndex={-1} />
      )}
      {canPlay && (
        <button
          type="button"
          className="hr-ctl ds-vid-ctl"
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
