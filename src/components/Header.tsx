"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { Lockup } from "./Logo";
import { CloseIcon, MenuIcon, MoonIcon, SunIcon } from "./Icons";
import { SOCIALS, SocialLinks } from "./Socials";

const NAV = [
  { href: "#auction", label: "How it works" },
  { href: "#escrow", label: "Escrow" },
  { href: "#market", label: "Pricing" },
  { href: "#providers", label: "Providers" },
  { href: "#faq", label: "FAQ" },
];

type Theme = "light" | "dark";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const t = document.documentElement.getAttribute("data-theme");
    setTheme(t === "dark" ? "dark" : "light");
  }, []);

  // The new theme grows as a circle from the button over a still picture of
  // the old one, as Telegram does (View Transitions; CSS in globals.css,
  // "Theme switch"). Without that API, or with reduced motion, it just swaps.
  function toggle(e: MouseEvent<HTMLButtonElement>) {
    const next: Theme = theme === "dark" ? "light" : "dark";
    const root = document.documentElement;
    const apply = () => {
      root.setAttribute("data-theme", next);
      try {
        localStorage.setItem("dawnbid-theme-v2", next);
      } catch {}
      flushSync(() => setTheme(next));
    };
    if (!("startViewTransition" in document) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      apply();
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    // Far enough to reach the corner furthest from the button.
    const end = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    root.classList.add("vt-theme");
    const t = document.startViewTransition(apply);
    t.ready
      .then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
          { duration: 650, easing: "cubic-bezier(0.32, 0.72, 0, 1)", pseudoElement: "::view-transition-new(root)" },
        );
      })
      .catch(() => {});
    t.finished.finally(() => root.classList.remove("vt-theme"));
  }

  // Light until the stored choice is read, so the icon matches the default page.
  const isLight = theme !== "dark";
  return (
    <button
      type="button"
      className="btn btn-ghost icon-btn"
      onClick={toggle}
      aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
      title={isLight ? "Dark mode" : "Light mode"}
    >
      {isLight ? <MoonIcon /> : <SunIcon />}
    </button>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const moreBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    sheetRef.current?.querySelector<HTMLElement>("a")?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // More menu: closes on Escape (focus back to the button), on a click
  // outside, and when focus leaves it.
  useEffect(() => {
    if (!more) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMore(false);
        moreBtnRef.current?.focus();
      }
    }
    function onDown(e: PointerEvent) {
      if (!moreRef.current?.contains(e.target as Node)) setMore(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [more]);

  return (
    <header className={`site-header ${scrolled ? "is-scrolled" : ""}`}>
      <div className="header-inner">
        <a href="#top" className="brand-link" aria-label="DawnBid, back to top">
          <Lockup size={26} />
        </a>
        <nav aria-label="Sections" className="desktop-nav">
          {NAV.map((n) => (
            <a key={n.href} href={n.href}>
              {n.label}
            </a>
          ))}
          <div
            className="more"
            ref={moreRef}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setMore(false);
            }}
          >
            <button
              ref={moreBtnRef}
              type="button"
              className={`more-btn ${more ? "is-open" : ""}`}
              aria-expanded={more}
              aria-controls="more-panel"
              onClick={() => setMore((v) => !v)}
            >
              More
              <svg className="more-caret" viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
                <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {more && (
              <div id="more-panel" className="more-panel">
                <ul className="more-list">
                  {SOCIALS.map(({ label, desc, href, Icon }) => (
                    <li key={label}>
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="more-item"
                        onClick={() => setMore(false)}
                      >
                        <span className="more-icon">
                          <Icon size={18} />
                        </span>
                        <span className="more-text">
                          <span className="more-title">{label}</span>
                          <span className="more-desc">{desc}</span>
                        </span>
                        <svg className="more-ext" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                          <path d="M4 2h6v6M10 2 3 9" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </nav>
        <div className="header-actions">
          <span className="chain-pill">
            <span className="dot" aria-hidden="true" />
            Robinhood Chain
          </span>
          <ThemeToggle />
          <Link href="/app" className="btn btn-primary header-cta">
            Open the app
          </Link>
          <button
            ref={triggerRef}
            type="button"
            className="btn btn-secondary menu-btn"
            aria-expanded={open}
            aria-controls="mobile-sheet"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <CloseIcon size={16} /> : <MenuIcon size={16} />}
            Menu
          </button>
        </div>
      </div>
      {open && (
        <div id="mobile-sheet" ref={sheetRef} className="mobile-sheet">
          <nav aria-label="Sections">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} onClick={() => setOpen(false)}>
                {n.label}
              </a>
            ))}
            <div className="sheet-foot">
              <SocialLinks />
              <Link href="/app" className="btn btn-primary" onClick={() => setOpen(false)}>
                Open the app
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
