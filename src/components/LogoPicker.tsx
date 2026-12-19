"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { LOGOS, MarkIcon, type LogoId } from "./Logo";

// A small pill beside the wordmark (like the version pill on tailwindcss.com).
// It opens a menu of logo candidates; picking one sets html[data-logo], which
// every LogoMark on the page follows with an animated swap. The choice is kept
// in localStorage and put back before paint by the head script in layout.tsx.
const KEY = "dawnbid-logo";
const FAVICON: Record<LogoId, string> = {
  sun: "/brand/favicon.svg",
  fold: "/brand/favicon-fold.svg",
  burst: "/brand/favicon-burst.svg",
};

function readLogo(): LogoId {
  const l = document.documentElement.dataset.logo;
  return LOGOS.find((x) => x.id === l)?.id ?? "sun";
}

function setFavicon(logo: LogoId) {
  document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]').forEach((l) => {
    l.href = FAVICON[logo];
  });
}

export function LogoPicker() {
  const [logo, setLogo] = useState<LogoId>("sun");
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);

  // The head script may already have set another logo.
  useEffect(() => {
    const l = readLogo();
    setLogo(l);
    if (l !== "sun") setFavicon(l);
  }, []);

  // Open: focus the chosen row. Close on a click outside.
  useEffect(() => {
    if (!open) return;
    items.current[LOGOS.findIndex((l) => l.id === logo)]?.focus();
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, logo]);

  const choose = (id: LogoId) => {
    document.documentElement.dataset.logo = id;
    try {
      localStorage.setItem(KEY, id);
    } catch {}
    setFavicon(id);
    setLogo(id);
    setOpen(false);
    pill.current?.focus();
  };

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = items.current.findIndex((el) => el === document.activeElement);
    const n = LOGOS.length;
    const go = (j: number) => {
      e.preventDefault();
      items.current[(j + n) % n]?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(n - 1);
    else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      pill.current?.focus();
    } else if (e.key === "Tab") setOpen(false);
  };

  const current = LOGOS.find((l) => l.id === logo)!;

  return (
    <div className="lg" ref={wrap}>
      <button
        ref={pill}
        type="button"
        className="lg-pill"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="lg-menu"
        aria-label={`Logo: ${current.label}. Choose a logo`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        {current.label}
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4.5 6.5 8 10l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div id="lg-menu" role="menu" aria-label="Logo" className="lg-menu" onKeyDown={onMenuKey}>
          {LOGOS.map((l, i) => (
            <button
              key={l.id}
              ref={(el) => {
                items.current[i] = el;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={l.id === logo}
              tabIndex={-1}
              className="lg-item"
              onClick={() => choose(l.id)}
            >
              <span className="lg-thumb">
                <MarkIcon logo={l.id} size={14} />
              </span>
              <span>{l.label}</span>
              {l.id === logo ? (
                <svg className="lg-check" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3.5 8.5 6.5 11.5 12.5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <span />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
