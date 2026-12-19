"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/app/ui";

/** "db_test_" + dots + last four. Everything after the last underscore is hidden. */
export function maskSecret(v: string) {
  const cut = v.lastIndexOf("_") + 1;
  return `${v.slice(0, cut)}${"•".repeat(10)}${v.slice(-4)}`;
}

/** A secret shown masked, with icon buttons to reveal and copy. Used by API keys, webhook secrets and runner tokens. */
export function Secret({ value, label }: { value: string; label: string }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1400);
    return () => clearTimeout(t);
  }, [copied]);
  const eye = `${shown ? "Hide" : "Reveal"} ${label}`;
  return (
    <span className="pd-secret dv-secret">
      <span className="ap-id">{shown ? value : maskSecret(value)}</span>
      <span className="ap-actions">
        <button type="button" className="lp-btn lp-btn-sm ap-icon-btn" aria-pressed={shown} aria-label={eye} title={eye} onClick={() => setShown(!shown)}>
          <Icon name={shown ? "eyeOff" : "eye"} />
        </button>
        <button
          type="button"
          className="lp-btn lp-btn-sm ap-icon-btn"
          aria-label={copied ? `${label} copied` : `Copy ${label}`}
          title={`Copy ${label}`}
          onClick={() => navigator.clipboard?.writeText(value).then(() => setCopied(true), () => setCopied(false))}
        >
          <Icon name={copied ? "check" : "copy"} />
        </button>
      </span>
    </span>
  );
}
