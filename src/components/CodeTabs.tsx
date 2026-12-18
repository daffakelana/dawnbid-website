"use client";

import { useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "./Icons";
import { highlight } from "./highlight";

type Tab = { id: string; label: string; caption: string; code: string };

export function CodeTabs({ tabs }: { tabs: Tab[] }) {
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tab = tabs[active];

  function legacyCopy(text: string) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "absolute";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(tab.code);
      setCopied("done");
    } catch {
      setCopied(legacyCopy(tab.code) ? "done" : "failed");
    }
    window.setTimeout(() => setCopied("idle"), 2000);
  }

  function onKey(e: React.KeyboardEvent, i: number) {
    let next = i;
    if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
    else return;
    e.preventDefault();
    setActive(next);
    setCopied("idle");
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="card code-card">
      <div className="code-head">
        <div role="tablist" aria-label="Integration examples" className="code-tabs">
          {tabs.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              role="tab"
              type="button"
              id={`tab-${t.id}`}
              aria-selected={i === active}
              aria-controls={`panel-${t.id}`}
              tabIndex={i === active ? 0 : -1}
              onClick={() => {
                setActive(i);
                setCopied("idle");
              }}
              onKeyDown={(e) => onKey(e, i)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-ghost" onClick={copy} aria-live="polite">
          {copied === "done" ? <CheckIcon size={16} /> : <CopyIcon />}
          {copied === "done" ? "Copied" : copied === "failed" ? "Copy failed" : "Copy"}
        </button>
      </div>
      <div
        role="tabpanel"
        id={`panel-${tab.id}`}
        aria-labelledby={`tab-${tab.id}`}
        className="code-panel"
        tabIndex={0}
      >
        <p className="code-caption">{tab.caption}</p>
        <pre>
          <code>{highlight(tab.code)}</code>
        </pre>
      </div>
    </div>
  );
}
