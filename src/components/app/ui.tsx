"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { formatMicro } from "@/lib/store";
import { Reveal } from "@/components/lp/Reveal";
import { Icon, type IconName } from "./icons";

export { Icon, type IconName };

/*
 * The app kit. Every screen is built from these, with the landing classes
 * (lp-btn, seg, chip, field/input, dim, sh-tick) and app.css. See the
 * header comment in app.css for the rules.
 */

/** Page opener: green tick on the rail, a two-tone h1, one line of context, actions. */
export function PageHead({
  title,
  dim,
  context,
  actions,
  children,
}: {
  title: ReactNode;
  dim?: ReactNode;
  context?: ReactNode;
  actions?: ReactNode;
  /** Older call sites pass the context line as children. */
  children?: ReactNode;
  /** Ignored: the app has no eyebrows. Kept so older call sites still compile. */
  label?: string;
}) {
  const line = context ?? children;
  // Page titles are plain names ("Market", not "Market."). The dim part is only for facts, like a job's size.
  const name = typeof title === "string" ? title.replace(/\.$/, "") : title;
  return (
    <Reveal className="ap-head" threshold={0.1}>
      <span className="sh-tick" aria-hidden="true" />
      <div className="ap-head-copy">
        <h1 className="ap-title">
          {name}
          {dim && (
            <>
              {" "}
              <span className="dim">{dim}</span>
            </>
          )}
        </h1>
        {line && <p className="ap-context">{line}</p>}
      </div>
      {actions && <div className="ap-head-actions">{actions}</div>}
    </Reveal>
  );
}

/** A block of a page: full-width hairline on top, a two-tone h2, an optional aside. */
export function Section({
  id,
  title,
  dim,
  aside,
  hideTitle = false,
  children,
  className = "",
}: {
  id: string;
  title: ReactNode;
  dim?: ReactNode;
  aside?: ReactNode;
  /** For a page whose only section would repeat the page title. Screen readers still get it. */
  hideTitle?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`ap-sec ${className}`} aria-labelledby={id}>
      <div className={hideTitle ? "sr-only" : "ap-sec-head"}>
        <h2 id={id} className="ap-h2">
          {typeof title === "string" ? title.replace(/\.$/, "") : title}
          {dim && (
            <>
              {" "}
              <span className="dim">{dim}</span>
            </>
          )}
        </h2>
        {aside && <div className="ap-sec-aside">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** Links between the screens of one area, e.g. the provider pages. */
export function SubNav({ label, items }: { label: string; items: { href: string; label: string; exact?: boolean }[] }) {
  const path = usePathname();
  return (
    <nav className="ap-tabs" aria-label={label}>
      {items.map((it) => {
        const on = it.exact ? path === it.href : path === it.href || path.startsWith(`${it.href}/`);
        return (
          <Link key={it.href} href={it.href} aria-current={on ? "page" : undefined}>
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** A short fact led by an icon: <Meta icon="globe">US, EU</Meta>. Give a label when the icon alone carries meaning. */
export function Meta({ icon, label, children, className = "" }: { icon: IconName; label?: string; children: ReactNode; className?: string }) {
  return (
    <span className={`ap-meta ${className}`} title={label}>
      <Icon name={icon} size={14} />
      {label && <span className="sr-only">{label}: </span>}
      <span>{children}</span>
    </span>
  );
}

/** Value on top, label under it. */
export function Facts({ items, className = "" }: { items: { k: string; v: ReactNode }[]; className?: string }) {
  return (
    <dl className={`ap-facts ${className}`}>
      {items.map((f) => (
        <div key={f.k}>
          <dt>{f.k}</dt>
          <dd>{f.v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Label left, value right, hairline rows. Mark the last row as the total if it is one. */
export function Kv({ rows, total = false, className = "" }: { rows: { k: ReactNode; v: ReactNode }[]; total?: boolean; className?: string }) {
  return (
    <dl className={`ap-kv ${className}`}>
      {rows.map((r, i) => (
        <div key={i} className={total && i === rows.length - 1 ? "is-total" : undefined}>
          <dt>{r.k}</dt>
          <dd>{r.v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Usdg({ micro, sign, className = "" }: { micro: string | bigint; sign?: boolean; className?: string }) {
  const n = BigInt(micro);
  const text = sign && n > BigInt(0) ? `+${formatMicro(n)}` : formatMicro(n);
  return (
    <span className={`num ${className}`}>
      {text}
      <span className="unit">USDG</span>
    </span>
  );
}

export function CopyText({ value, display, label }: { value: string; display?: string; label: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1400);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <button
      type="button"
      className="ap-copy ap-id"
      onClick={() => {
        navigator.clipboard?.writeText(value).then(
          () => setDone(true),
          () => setDone(false),
        );
      }}
      aria-label={`Copy ${label}`}
      title={`Copy ${value}`}
    >
      <span>{display ?? value}</span>
      <span className={`ap-copy-state${done ? " is-done" : ""}`}>
        <Icon name={done ? "check" : "copy"} size={14} />
      </span>
      <span className="sr-only" aria-live="polite">
        {done ? "Copied" : ""}
      </span>
    </button>
  );
}

/** One of the landing's 3D renders, light and dark, as a still. */
export type StillName = "coins-fund" | "coins-paid" | "coins-back" | "batch-file" | "provider-rack" | "hero-auction";

export function Still({ name, alt = "", className = "" }: { name: StillName; alt?: string; className?: string }) {
  return (
    <span className={`ap-still ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="is-light" src={`/3d/${name}-still.webp`} width={1200} height={1200} alt={alt} loading="lazy" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="is-dark" src={`/3d/${name}-dark-still.webp`} width={1200} height={1200} alt={alt} loading="lazy" />
    </span>
  );
}

const STEPS = [
  { href: "/app/new", label: "Batch" },
  { href: "/app/new/compare", label: "Compare" },
  { href: "/app/new/confirm", label: "Confirm" },
];

export function FlowSteps({ current, reachable }: { current: 0 | 1 | 2; reachable: number }) {
  return (
    <ol className="ap-flow" aria-label="New batch steps">
      {STEPS.map((s, i) => {
        const state = i < current ? "is-done" : i === current ? "is-active" : "";
        return (
          <li key={s.href} className={state}>
            {i !== current && i <= reachable ? (
              <Link href={s.href}>{s.label}</Link>
            ) : (
              <span aria-current={i === current ? "step" : undefined}>{s.label}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Empty state: what is missing and the one action that fills it. Add a line only for what the title can't say. Optional 3D still. */
export function Empty({ title, children, action, art }: { title: string; children?: ReactNode; action?: ReactNode; art?: StillName }) {
  return (
    <div className={`ap-empty${art ? "" : " is-plain"}`}>
      {art && <Still name={art} />}
      <div>
        <p className="ap-empty-title">{title}</p>
        {children && <p>{children}</p>}
        {action && <div className="ap-empty-action ap-actions">{action}</div>}
      </div>
    </div>
  );
}

export function Loading({ what }: { what: string }) {
  return (
    <div className="ap-loading" role="status">
      <span className="ap-spinner" aria-hidden="true" />
      Loading {what}
    </div>
  );
}

/** Native dialog: Escape closes it and focus returns to the opener. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`ap-dialog ${wide ? "is-wide" : ""}`}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby={titleId}
    >
      <div className="ap-dialog-inner">
        <div className="ap-dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="lp-btn lp-btn-sm ap-icon-btn" onClick={onClose} aria-label="Close">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {open && children}
      </div>
    </dialog>
  );
}

/** Current time, read only in the browser (0 until mounted), so prerendering stays static. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
