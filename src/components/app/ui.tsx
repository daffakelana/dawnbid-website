"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatMicro } from "@/lib/store";

export function PageHead({
  label,
  title,
  children,
  actions,
}: {
  label?: string;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="ap-head">
      <div className="ap-head-copy">
        {label && <p className="label">{label}</p>}
        <h1 className="ap-title">{title}</h1>
        {children && <p className="ap-lead">{children}</p>}
      </div>
      {actions && <div className="ap-head-actions">{actions}</div>}
    </div>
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
      className="ap-copy mono"
      onClick={() => {
        navigator.clipboard?.writeText(value).then(() => setDone(true), () => setDone(false));
      }}
      aria-label={`Copy ${label}`}
      title={value}
    >
      <span>{display ?? value}</span>
      <span className="ap-copy-state" aria-live="polite">
        {done ? "Copied" : "Copy"}
      </span>
    </button>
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
        const inner = (
          <>
            <span className="ap-flow-n mono">{String(i + 1).padStart(2, "0")}</span>
            {s.label}
          </>
        );
        return (
          <li key={s.href} className={state}>
            {i !== current && i <= reachable ? (
              <Link href={s.href}>{inner}</Link>
            ) : (
              <span aria-current={i === current ? "step" : undefined}>{inner}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="ap-empty">
      <p className="ap-empty-title">{title}</p>
      <p className="muted">{children}</p>
      {action && <div className="ap-empty-action">{action}</div>}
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
      aria-labelledby="dlg-title"
    >
      <div className="ap-dialog-inner">
        <div className="ap-dialog-head">
          <h2 id="dlg-title">{title}</h2>
          <button type="button" className="btn btn-ghost icon-btn" onClick={onClose} aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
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
