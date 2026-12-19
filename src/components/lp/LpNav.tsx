"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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

/** `away`: the nav sits on another page, so its links go back to the home page sections. */
export function LpNav({ away = false }: { away?: boolean }) {
  const links = away ? LINKS.map((l) => ({ ...l, href: `/${l.href}` })) : LINKS;
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const app = useOpenApp();

  useEffect(() => {
    if (!open) return;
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
          <nav aria-label="Sections" className="lp-nav-links">
            {links.map((l) => (
              <a key={l.href} href={l.href}>
                {l.label}
              </a>
            ))}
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
        {open && (
          <nav id="lp-menu" aria-label="Sections" className="lp-menu">
            {links.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)}>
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
        )}
      </header>
      {/* Outside the header: landing rules hide .lp-nav .lp-btn-primary on phones. */}
      {app.dialog}
    </>
  );
}
