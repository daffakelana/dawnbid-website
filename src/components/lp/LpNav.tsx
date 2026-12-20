"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Lockup } from "@/components/Logo";
import { LogoPicker } from "@/components/LogoPicker";
import { ThemeToggle } from "@/components/Header";
import { useOpenApp } from "./OpenApp";

type NavLink = { href: string; label: string };

// On the home page every link points at a section of that page.
const LINKS: NavLink[] = [
  { href: "#auction", label: "How it works" },
  { href: "#money", label: "Pricing" },
  { href: "#how", label: "Send a batch" },
  { href: "#stack", label: "Agents & API" },
  { href: "#providers", label: "Providers" },
  { href: "#faq", label: "FAQ" },
];

// Every section in page order and the link it belongs to. Sections the nav
// does not name still end the run before them: Rates reads as Pricing, and
// the closing strip after the FAQ belongs to no link.
const SECTIONS: [id: string, href: string | null][] = [
  ["auction", "#auction"],
  ["money", "#money"],
  ["rates", "#money"],
  ["how", "#how"],
  ["stack", "#stack"],
  ["providers", "#providers"],
  ["faq", "#faq"],
  ["start", null],
];

/** The link of the section being read: the last one whose top has passed a
 *  line 40% down the window. Null in the opening and the closing strip. */
function useActiveSection(on: boolean) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const line = window.innerHeight * 0.4;
      let href: string | null = null;
      for (const [id, link] of SECTIONS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) href = link;
      }
      setActive(href);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [on]);
  return active;
}

/** `away`: the nav sits on another page, so its links go back to the home page sections. */
export function LpNav({ away = false }: { away?: boolean }) {
  const links = away ? LINKS.map((l) => ({ ...l, href: `/${l.href}` })) : LINKS;
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const shown = useRef(false);
  const app = useOpenApp();
  const active = useActiveSection(!away);

  // The line under the current link. It slides from link to link; when it
  // first shows (or after a resize or the font arriving) it is put in place
  // without sliding, then fades in. Written to the element, not to state, so
  // scrolling never re-renders the nav for it.
  useLayoutEffect(() => {
    const box = bar.current;
    const line = mark.current;
    if (!box || !line) return;
    const place = (slide: boolean) => {
      const a = box.querySelector<HTMLElement>("a[aria-current]");
      if (!a) {
        line.removeAttribute("data-on");
        shown.current = false;
        return;
      }
      // The line spans the whole row and is cut down to the text by clip-path:
      // a scaled 1 px bar blurs its ends into a slant.
      const pad = parseFloat(getComputedStyle(a).paddingLeft) || 0;
      const left = a.offsetLeft + pad;
      const right = box.clientWidth - (a.offsetLeft + a.offsetWidth - pad);
      const to = `inset(0 ${right}px 0 ${left}px round 1px)`;
      if (slide && shown.current) {
        line.style.clipPath = to;
      } else {
        line.style.transition = "none";
        line.style.clipPath = to;
        void line.offsetWidth;
        line.style.transition = "";
      }
      line.setAttribute("data-on", "");
      shown.current = true;
    };
    place(true);
    const again = () => place(false);
    window.addEventListener("resize", again);
    document.fonts?.ready.then(again);
    return () => window.removeEventListener("resize", again);
  }, [active]);

  useEffect(() => {
    if (!open) return;
    // Into the sidebar, so a keyboard user starts on its first link.
    menu.current?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <header className="lp-nav" data-open={open || undefined}>
        <div className="lp-nav-in">
          <div className="lp-brand">
            <Link
              href="/"
              className="brand-link"
              aria-label="Dawnbid home"
              rel="home"
            >
              <Lockup size={24} />
            </Link>
            <LogoPicker />
          </div>
          <nav ref={bar} aria-label="Sections" className="lp-nav-links">
            {links.map((l) => (
              <a key={l.href} href={l.href} aria-current={active === l.href ? "true" : undefined}>
                {l.label}
              </a>
            ))}
            <span ref={mark} className="lp-nav-mark" aria-hidden="true" />
          </nav>
          <div className="lp-nav-end">
            <ThemeToggle />
            <button
              type="button"
              className="lp-btn lp-btn-sm lp-nav-app"
              onClick={() => app.start()}
            >
              Open the app
            </button>
            <Link href="/app/new" className="lp-btn lp-btn-sm lp-btn-primary" onClick={app.gate}>
              Start a batch
            </Link>
            <button
              ref={btn}
              type="button"
              className="lp-btn lp-btn-sm lp-nav-menu"
              aria-expanded={open}
              aria-controls="lp-menu"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? "Close" : "Menu"}
            </button>
          </div>
        </div>
      </header>
      {/* Phones and tablets: a sidebar that slides in from the left under the
          bar, over a dimmed page. It stays mounted so it can slide out too;
          inert keeps it out of reach while closed. */}
      <div className="lp-menu-scrim" data-open={open || undefined} aria-hidden="true" onClick={() => {
          setOpen(false);
          btn.current?.focus();
        }} />
      <nav ref={menu} id="lp-menu" aria-label="Sections" className="lp-menu" data-open={open || undefined} inert={!open}>
        {links.map((l) => (
          <a key={l.href} href={l.href} aria-current={active === l.href ? "true" : undefined} onClick={() => setOpen(false)}>
            {l.label}
          </a>
        ))}
        <button
          type="button"
          className="lp-linkbtn"
          onClick={() => {
            setOpen(false);
            app.start();
          }}
        >
          Open the app
        </button>
        <Link href="/design-system" onClick={() => setOpen(false)}>
          Design system
        </Link>
      </nav>
      {/* Outside the header: landing rules hide .lp-nav .lp-btn-primary on phones. */}
      {app.dialog}
    </>
  );
}
