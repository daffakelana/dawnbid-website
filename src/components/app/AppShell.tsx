"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Lockup } from "../Logo";
import { LogoPicker } from "../LogoPicker";
import { ThemeToggle } from "../Header";
import { advance, getState, signOut, useAppState } from "@/lib/store";
import { NavIcon, type NavIconName } from "./NavIcons";
import { Loading, PageHead, Still, type StillName } from "./ui";
import { SignInDialog, WalletButton } from "./Wallet";

type Item = { href: string; label: string; icon: NavIconName; match: (p: string) => boolean };

// Two groups: buying, then the provider and developer side.
const GROUPS: Item[][] = [
  [
    { href: "/app", label: "Market", icon: "market", match: (p) => p === "/app" },
    { href: "/app/new", label: "New batch", icon: "newBatch", match: (p) => p.startsWith("/app/new") },
    { href: "/app/jobs", label: "Jobs", icon: "jobs", match: (p) => p.startsWith("/app/jobs") },
    { href: "/app/wallet", label: "Wallet", icon: "wallet", match: (p) => p.startsWith("/app/wallet") },
  ],
  [
    { href: "/app/providers", label: "Providers", icon: "providers", match: (p) => p.startsWith("/app/providers") },
    { href: "/app/provider", label: "Provide GPUs", icon: "gpus", match: (p) => p === "/app/provider" || p.startsWith("/app/provider/") },
    { href: "/app/developers", label: "Developers", icon: "developers", match: (p) => p.startsWith("/app/developers") },
  ],
];

const ORDER = GROUPS.flat();

export function AppShell({ children }: { children: ReactNode }) {
  // The demo clock: move jobs forward, and end a session once it expires.
  useEffect(() => {
    function tick() {
      advance();
      const st = getState();
      if (st.session && Date.now() > st.session.expiresAt) signOut();
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      <a href="#app-main" className="skip-link">
        Skip to content
      </a>
      <Suspense fallback={<AppNav path={null} />}>
        <AppNavLive />
      </Suspense>
      <div className="ap-body">
        <main id="app-main" className="lp ap">
          <Suspense fallback={<GateWait />}>
            <Gate>{children}</Gate>
          </Suspense>
        </main>
        <footer className="lp-foot">
          <div className="lp-foot-brand">
            <Lockup size={22} />
            <p>Prototype from whitepaper v1.0. Example data, no real funds.</p>
          </div>
          <nav aria-label="Footer" className="lp-foot-links">
            <Link href="/">Home</Link>
            <Link href="/app">Market</Link>
            <Link href="/app/provider">Provide GPUs</Link>
            <Link href="/app/developers">Developers</Link>
            <Link href="/design-system">Design system</Link>
          </nav>
        </footer>
      </div>
    </>
  );
}

// Signed out, only the Market opens. Every other page (jobs, wallet, providers,
// new batch, developer keys) shows a sign-in screen in its place, and turns
// back into the page the moment a session starts. The session lives in this
// browser only, so the server never knows it: until the browser has read it,
// a gated page draws nothing but a loading line, never its content.
const GATE_ART: Record<string, StillName> = {
  "/app/wallet": "coins-fund",
  "/app/providers": "provider-rack",
  "/app/provider": "provider-rack",
};

function Gate({ children }: { children: ReactNode }) {
  const path = usePathname();
  const s = useAppState();
  const [signing, setSigning] = useState(false);

  if (path === "/app") return children;
  if (!s.hydrated) return <GateWait />;
  if (s.session) return children;

  const item = ORDER.find((i) => i.match(path));
  const art = (item && GATE_ART[item.href]) ?? "batch-file";
  return (
    <div className="ap-page">
      <PageHead title={item?.label ?? "Sign in"} />
      <div className="wl-signin">
        <Still name={art} className="wl-signin-art" />
        <div className="wl-signin-copy">
          <h2 className="ap-h2">Sign in to open this page.</h2>
          <p className="ap-p">Signing in can&apos;t spend.</p>
          <div className="ap-actions">
            <button type="button" className="lp-btn lp-btn-primary lp-btn-lg" onClick={() => setSigning(true)}>
              Sign in with Ethereum
            </button>
            <Link href="/app" className="lp-btn lp-btn-lg">
              Browse the market
            </Link>
          </div>
        </div>
      </div>
      <SignInDialog open={signing} onClose={() => setSigning(false)} />
    </div>
  );
}

function GateWait() {
  return (
    <div className="ap-page">
      <Loading what="page" />
    </div>
  );
}

// usePathname is request data on dynamic routes, so the active link renders inside Suspense.
function AppNavLive() {
  return <AppNav path={usePathname()} />;
}

function useRunning() {
  const s = useAppState();
  return s.jobs.filter((j) => j.phase === "auction" || j.phase === "running").length;
}

function NavLink({
  item,
  path,
  running,
  className,
  named = false,
  index,
}: {
  item: Item;
  path: string | null;
  running: number;
  className: string;
  named?: boolean;
  index?: number;
}) {
  const on = path ? item.match(path) : false;
  const count = item.href === "/app/jobs" ? running : 0;
  return (
    // The rail hides names while closed, so its links carry the name themselves.
    <Link
      href={item.href}
      className={className}
      aria-current={on ? "page" : undefined}
      style={index === undefined ? undefined : ({ "--i": index } as CSSProperties)}
      aria-label={named ? `${item.label}${count > 0 ? `, ${count} running` : ""}` : undefined}
    >
      <NavIcon name={item.icon} />
      <span className="ap-nl-label">{item.label}</span>
      {count > 0 && (
        <span className="ap-nl-count">
          <span aria-hidden="true">{count}</span>
          <span className="sr-only">, {count} running</span>
        </span>
      )}
      {count > 0 && <span className="ap-nl-dot" aria-hidden="true" />}
    </Link>
  );
}

function AppNav({ path }: { path: string | null }) {
  const running = useRunning();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);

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

  // Close the phone menu after a route change.
  useEffect(() => setOpen(false), [path]);

  return (
    <>
      <header className="lp-nav ap-nav" data-open={open || undefined}>
        <div className="lp-nav-in">
          <div className="lp-brand">
            <Link href="/" className="brand-link" aria-label="Dawnbid home" rel="home">
              <Lockup size={24} />
            </Link>
            <LogoPicker />
          </div>
          <div className="lp-nav-end">
            <span className="ap-theme">
              <ThemeToggle />
            </span>
            <WalletButton />
            <button
              ref={btn}
              type="button"
              className="lp-btn lp-btn-sm lp-nav-menu"
              aria-expanded={open}
              aria-controls="ap-menu"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? "Close" : "Menu"}
            </button>
          </div>
        </div>
      </header>
      {/* Phones: the same sidebar as on a desktop, slid in from the left under
          the bar (landing.css "Phone menu"). Mounted while closed so it can
          slide out; inert keeps it out of reach. */}
      <div className="lp-menu-scrim ap-pmenu-scrim" data-open={open || undefined} aria-hidden="true" onClick={() => {
          setOpen(false);
          btn.current?.focus();
        }} />
      <nav ref={menu} id="ap-menu" aria-label="App" className="lp-menu ap-pmenu" data-open={open || undefined} inert={!open}>
        {GROUPS.map((g, i) => (
          <Fragment key={i}>
            {i > 0 && <span className="ap-pmenu-sep" aria-hidden="true" />}
            {g.map((it) => (
              <NavLink key={it.href} item={it} path={path} running={running} className="ap-pmenu-a" />
            ))}
          </Fragment>
        ))}
        <span className="ap-pmenu-sep" aria-hidden="true" />
        <Link href="/" className="ap-pmenu-a">
          <NavIcon name="site" />
          <span className="ap-nl-label">Back to the site</span>
        </Link>
        <div className="ap-menu-theme">
          <span>Theme</span>
          <ThemeToggle />
        </div>
      </nav>
      <Rail path={path} running={running} />
    </>
  );
}

// Desktop sidebar: icons only, widens over the page to show names while a mouse
// rests on it (after a short pause, so passing across it does nothing) or while
// a keyboard user tabs through it. Touch never widens it: a tap just opens the page.
function Rail({ path, running }: { path: string | null; running: number }) {
  const [wide, setWide] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <nav
      aria-label="App"
      className="ap-rail"
      data-wide={wide || undefined}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setWide(true), 120);
      }}
      onPointerLeave={(e) => {
        window.clearTimeout(timer.current);
        if (!e.currentTarget.querySelector(":focus-visible")) setWide(false);
      }}
      onFocus={(e) => {
        if ((e.target as HTMLElement).matches(":focus-visible")) setWide(true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setWide(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setWide(false);
      }}
    >
      <span className="ap-rail-bg" aria-hidden="true" />
      <span className="ap-rail-edge" aria-hidden="true" />
      <div className="ap-rail-in">
        {GROUPS.map((g, i) => (
          <Fragment key={i}>
            {i > 0 && <span className="ap-rail-sep" aria-hidden="true" />}
            {g.map((it) => (
              <NavLink
                key={it.href}
                item={it}
                path={path}
                running={running}
                className="ap-rail-a"
                named
                index={ORDER.indexOf(it)}
              />
            ))}
          </Fragment>
        ))}
      </div>
    </nav>
  );
}
