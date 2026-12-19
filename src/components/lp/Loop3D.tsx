"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

// Blender loops (6 s, 1200 x 1200, VP9 with alpha) in /public/3d, one light and
// one dark file per clip, plus a still of the finished state. A group plays its
// clips in step: the three coin stacks wait until all three can play, then
// start together. One pause button per group, because the loops run past 5 s
// (WCAG 2.2.2). The stills cover reduced motion, no JavaScript, and Safari,
// which draws VP9 alpha on black.
type Theme = "light" | "dark";

const readTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
const file = (name: string, theme: Theme) => `/3d/${name}${theme === "dark" ? "-dark" : ""}.webm`;

type Group = {
  theme: Theme | null;
  motion: boolean;
  seen: boolean;
  register: (v: HTMLVideoElement) => () => void;
  fail: () => void;
};

const Ctx = createContext<Group | null>(null);

export function LoopGroup({
  children,
  className = "",
  ctl = "bottom",
}: {
  children: ReactNode;
  className?: string;
  ctl?: "top" | "bottom";
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const vids = useRef(new Set<HTMLVideoElement>());
  const pos = useRef(0);
  const seekNext = useRef(false);
  const [theme, setTheme] = useState<Theme | null>(null);
  const [motion, setMotion] = useState(false);
  const [seen, setSeen] = useState(false);
  const [inView, setInView] = useState(false);
  const [live, setLive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [count, setCount] = useState(0);
  // A file that will not play falls back to the stills.
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);

  useEffect(() => {
    let cur = readTheme();
    setTheme(cur);
    // On a theme swap, note where the loop is so the other files pick up there.
    const mo = new MutationObserver(() => {
      const next = readTheme();
      if (next === cur) return;
      cur = next;
      const first = vids.current.values().next().value;
      if (first) pos.current = first.currentTime;
      seekNext.current = true;
      setTheme(next);
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const ua = navigator.userAgent;
    const safari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setMotion(!safari && !reduce);
    return () => mo.disconnect();
  }, []);

  // Load the files a little before the group scrolls in, start it once a
  // third of it shows, and stop decoding frames nobody can see.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const near = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          near.disconnect();
        }
      },
      { rootMargin: "400px 0px" },
    );
    const view = new IntersectionObserver(([e]) => setInView(e.intersectionRatio >= 0.3), {
      threshold: [0, 0.3],
    });
    near.observe(el);
    view.observe(el);
    return () => {
      near.disconnect();
      view.disconnect();
    };
  }, []);

  const register = useCallback((v: HTMLVideoElement) => {
    vids.current.add(v);
    setCount((c) => c + 1);
    return () => {
      vids.current.delete(v);
      setCount((c) => c + 1);
    };
  }, []);

  useEffect(() => {
    const list = [...vids.current];
    if (!motion || !theme || list.length === 0) return;
    let stale = false;
    const ready = (v: HTMLVideoElement) =>
      v.readyState >= 3
        ? Promise.resolve()
        : new Promise<void>((res) => v.addEventListener("canplay", () => res(), { once: true }));

    Promise.all(list.map(ready)).then(() => {
      if (stale) return;
      if (seekNext.current) {
        seekNext.current = false;
        for (const v of list) v.currentTime = v.duration ? pos.current % v.duration : pos.current;
      }
      if (paused || !inView) {
        for (const v of list) v.pause();
        return;
      }
      // Line every clip up on the first one, so the stacks finish together.
      const t = list[0].currentTime;
      for (const v of list) if (Math.abs(v.currentTime - t) > 0.05) v.currentTime = t;
      Promise.all(list.map((v) => v.play()))
        .then(() => !stale && setLive(true))
        .catch((err: DOMException) => {
          // A pause or source swap mid-start aborts play(); that is not a failure.
          if (stale || err.name === "AbortError") return;
          setLive(false);
          setFailed(true);
        });
    });
    return () => {
      stale = true;
    };
  }, [motion, theme, paused, inView, count]);

  const on = motion && !failed;
  const value = useMemo(() => ({ theme, motion: on, seen, register, fail }), [theme, on, seen, register, fail]);

  return (
    <Ctx.Provider value={value}>
      <div
        ref={wrap}
        className={`r3g ${className}${on ? " is-motion" : ""}${on && live ? " is-live" : ""}`}
      >
        {children}
        {on && (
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
    </Ctx.Provider>
  );
}

export function LoopClip({ name, alt, className = "" }: { name: string; alt: string; className?: string }) {
  const g = useContext(Ctx);
  const reg = useCallback((v: HTMLVideoElement | null) => (v && g ? g.register(v) : undefined), [g]);

  return (
    <div className={`r3 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="r3-still is-light" src={`/3d/${name}-still.webp`} width={1200} height={1200} loading="lazy" alt={alt} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="r3-still is-dark" src={`/3d/${name}-dark-still.webp`} width={1200} height={1200} loading="lazy" alt={alt} />
      {g?.motion && g.seen && g.theme && (
        <video
          ref={reg}
          className="r3-video"
          src={file(name, g.theme)}
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          tabIndex={-1}
          onError={g.fail}
        />
      )}
    </div>
  );
}
