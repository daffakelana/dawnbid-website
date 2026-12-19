"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import { Icon, Loading, SubNav, useNow, type IconName } from "@/components/app/ui";
import { getModel } from "@/lib/models";
import { dismissLoadError, syncProvider, useProvider, type Tone } from "@/lib/provider";

export const PROVIDER_NAV = [
  { href: "/app/provider", label: "Overview", exact: true },
  { href: "/app/provider/auctions", label: "Auctions" },
  { href: "/app/provider/offers", label: "Offers" },
  { href: "/app/provider/bond", label: "Bond" },
  { href: "/app/provider/setup", label: "Setup" },
];

/** Links between the provider screens. Sits right under each page head. */
export function ProviderNav() {
  return <SubNav label="Provider" items={PROVIDER_NAV} />;
}

/** Closes auctions and moves setup steps along, once a second, while any provider screen is open. */
export function ProviderSync() {
  useEffect(() => {
    const tick = () => syncProvider(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return null;
}

/** Provider state plus a ticking clock. `ready` is false until both exist in the browser. */
export function useProviderView() {
  const s = useProvider();
  const now = useNow(1000);
  return { s, now, ready: s.hydrated && now > 0 };
}

/** Loading until the saved state is read; a plain error line if it could not be read. */
export function ProviderGate({ what, children }: { what: string; children: ReactNode }) {
  const { s, ready } = useProviderView();
  if (!ready) return <Loading what={what} />;
  return (
    <>
      {s.loadError && (
        <div className="ap-alert is-bad" role="alert" style={{ marginBottom: 24 }}>
          <div style={{ flex: 1 }}>
            <strong>Saved data could not be read.</strong> Example data loaded instead.
          </div>
          <button type="button" className="lp-btn lp-btn-sm" onClick={dismissLoadError}>
            Dismiss
          </button>
        </div>
      )}
      {children}
    </>
  );
}

const TONE: Record<Tone | "win" | "quiet", string> = {
  good: "",
  neutral: "",
  warn: " is-warn",
  bad: " is-bad",
  win: " is-win",
  quiet: " is-quiet",
};

/** A status word with its dot. Colour never appears without the word. */
export function Word({ tone = "neutral", children }: { tone?: Tone | "win" | "quiet"; children: ReactNode }) {
  return <span className={`pd-state${TONE[tone]}`}>{children}</span>;
}

export function Progress({ done, total, label = "rows", brand = false }: { done: number; total: number; label?: "rows" | "slots"; brand?: boolean }) {
  const v = total ? Math.min(1, done / total) : 0;
  return (
    <div className="pd-prog">
      <span className={`ap-meter${brand ? " is-brand" : ""}`} aria-hidden="true">
        <span style={{ width: "100%", "--v": v } as CSSProperties} />
      </span>
      <span className="pd-prog-nums" title={label === "rows" ? "Rows" : "Slots"}>
        <Icon name={label === "rows" ? "rows" : "cpu"} size={14} />
        {done.toLocaleString("en-US")} of {total.toLocaleString("en-US")}
        <span className="sr-only"> {label}</span>
      </span>
    </div>
  );
}

export const modelName = (id: string) => getModel(id)?.name ?? id;

export const n = (v: number) => v.toLocaleString("en-US");

/** "2.4M" style token counts for dense rows. */
export function tokens(v: number) {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v % 1_000_000 ? 2 : 0).replace(/\.?0+$/, "")}M`;
  if (v >= 1000) return `${Math.round(v / 1000)}k`;
  return String(v);
}

/** A USDG figure without the kit's tabular wrapper, for sentences. */
export const usdgText = (micro: number) => `${(micro / 1_000_000).toFixed(6)} USDG`;

/** One short line led by an icon. */
export function Note({ icon = "info", children, status = false }: { icon?: IconName; children: ReactNode; status?: boolean }) {
  return (
    <p className="ap-note pd-note" role={status ? "status" : undefined}>
      <Icon name={icon} />
      <span>{children}</span>
    </p>
  );
}
