"use client";

import { useEffect, useRef, useState } from "react";

// Rendered in Blender: a 6 s loop at 30 fps (towers rise, three sheets drop
// into the vault, a fresh sheet appears, towers sink). It loops while on
// screen, with a pause button because it runs longer than 5 s. The still
// (frame 36) covers reduced motion, no JavaScript, and Safari, which draws
// VP9 alpha on black.
const VIDEO = { light: "/3d/hero-auction.webm", dark: "/3d/hero-auction-dark.webm" };
type Theme = keyof typeof VIDEO;

const readTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export function HeroRender() {
  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const pos = useRef(0);
  const seekNext = useRef(false);
  const [theme, setTheme] = useState<Theme | null>(null);
  const [canPlay, setCanPlay] = useState(false);
  const [live, setLive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    let cur = readTheme();
    setTheme(cur);
    // On a theme swap, note where the loop is so the other file picks up there.
    const mo = new MutationObserver(() => {
      const next = readTheme();
      if (next === cur) return;
      cur = next;
      if (video.current) pos.current = video.current.currentTime;
      seekNext.current = true;
      setLive(false);
      setTheme(next);
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const ua = navigator.userAgent;
    const safari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setCanPlay(!safari && !reduce);
    return () => mo.disconnect();
  }, []);

  // No point decoding frames nobody can see.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v || !canPlay || !theme) return;

    const run = () => {
      if (seekNext.current) {
        seekNext.current = false;
        v.currentTime = v.duration ? pos.current % v.duration : pos.current;
      }
      if (paused || !inView) {
        v.pause();
        return;
      }
      v.play()
        .then(() => setLive(true))
        .catch(() => setLive(false));
    };

    if (v.readyState >= 1) {
      run();
      return;
    }
    v.addEventListener("loadedmetadata", run, { once: true });
    return () => v.removeEventListener("loadedmetadata", run);
  }, [canPlay, theme, paused, inView]);

  return (
    <div ref={wrap} className={`hr${live ? " is-live" : ""}`}>
      <div className="hr-media">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="hr-still is-light"
          src="/3d/hero-auction-still.webp"
          width={1200}
          height={1200}
          fetchPriority="high"
          alt="Three GPU server stacks on a platform. The middle one is lit as the winner, beside an escrow vault taking in a batch file and a stack of USDG."
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="hr-still is-dark"
          src="/3d/hero-auction-dark-still.webp"
          width={1200}
          height={1200}
          fetchPriority="high"
          alt="Three GPU server stacks on a platform. The middle one is lit as the winner, beside an escrow vault taking in a batch file and a stack of USDG."
        />
        {canPlay && theme && (
          <video
            ref={video}
            className="hr-video"
            src={VIDEO[theme]}
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden="true"
            tabIndex={-1}
          />
        )}
      </div>
      {canPlay && (
        <button
          type="button"
          className="hr-ctl"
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
