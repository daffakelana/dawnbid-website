"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { Lockup } from "../Logo";
import { ThemeToggle } from "../Header";
import { advance, CHAIN_NAME, getState, signOut, useAppState } from "@/lib/store";
import { WalletButton } from "./Wallet";

const NAV = [
  { href: "/app", label: "Market", match: (p: string) => p === "/app", icon: "market" },
  { href: "/app/new", label: "New batch", match: (p: string) => p.startsWith("/app/new"), icon: "new" },
  { href: "/app/jobs", label: "Jobs", match: (p: string) => p.startsWith("/app/jobs"), icon: "jobs" },
  { href: "/app/wallet", label: "Wallet", match: (p: string) => p.startsWith("/app/wallet"), icon: "wallet" },
] as const;

function NavIcon({ kind }: { kind: (typeof NAV)[number]["icon"] }) {
  const p = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (kind === "market")
    return (
      <svg {...p}>
        <path d="M4 19V5M4 19h16M8 15l3.5-4 3 2.5L19 8" />
      </svg>
    );
  if (kind === "new")
    return (
      <svg {...p}>
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5M12 11v6M9 14h6" />
      </svg>
    );
  if (kind === "jobs")
    return (
      <svg {...p}>
        <path d="M4 6h16M4 12h16M4 18h10" />
      </svg>
    );
  return (
    <svg {...p}>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M3 10h18M16 14.5h2" />
    </svg>
  );
}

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
    <div className="ap">
      <a href="#app-main" className="skip-link">
        Skip to content
      </a>
      <header className="ap-header">
        <div className="ap-header-inner">
          <Link href="/" className="brand-link" aria-label="DawnBid home">
            <Lockup size={25} />
          </Link>
          <Suspense fallback={<TopNav path={null} />}>
            <TopNavLive />
          </Suspense>
          <div className="ap-header-actions">
            <span className="chain-pill ap-chain">
              <span className="dot" aria-hidden="true" />
              {CHAIN_NAME}
            </span>
            <ThemeToggle />
            <WalletButton />
          </div>
        </div>
      </header>

      <main id="app-main" className="ap-main">
        {children}
      </main>

      <Suspense fallback={<TabBar path={null} />}>
        <TabBarLive />
      </Suspense>
    </div>
  );
}

function useRunning() {
  const s = useAppState();
  return s.jobs.filter((j) => j.phase === "auction" || j.phase === "running").length;
}

// usePathname is request data on dynamic routes, so the active link renders inside Suspense.
function TopNavLive() {
  return <TopNav path={usePathname()} />;
}

function TabBarLive() {
  return <TabBar path={usePathname()} />;
}

function TopNav({ path }: { path: string | null }) {
  const running = useRunning();
  return (
    <nav aria-label="App" className="ap-nav">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={path && n.match(path) ? "page" : undefined}>
          {n.label}
          {n.href === "/app/jobs" && running > 0 && (
            <span className="ap-badge num" aria-label={`${running} running`}>
              {running}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

function TabBar({ path }: { path: string | null }) {
  const running = useRunning();
  return (
    <nav aria-label="App" className="ap-tabbar">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={path && n.match(path) ? "page" : undefined}>
          <NavIcon kind={n.icon} />
          <span>{n.label}</span>
          {n.href === "/app/jobs" && running > 0 && <span className="ap-tab-dot" aria-hidden="true" />}
        </Link>
      ))}
    </nav>
  );
}
