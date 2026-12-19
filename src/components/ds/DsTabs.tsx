"use client";

import { useEffect, useRef, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";

export type DsTab = { id: string; label: string; panel: ReactNode };

// The open tab lives in the address (#logo, #banners, ...), so a link, a
// reload or the back button lands on the same one. Clicks change it with
// replaceState, which fires no hashchange, so they announce it themselves.
const TAB_EVENT = "ds-tab";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener(TAB_EVENT, onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener(TAB_EVENT, onChange);
  };
}

const readHash = () => decodeURIComponent(window.location.hash.slice(1));
const noHash = () => "";

/** A row of tabs under the nav. One section shows at a time; the rest stay in the page, hidden. */
export function DsTabs({ tabs }: { tabs: DsTab[] }) {
  const hash = useSyncExternalStore(subscribe, readHash, noHash);
  const active = tabs.some((t) => t.id === hash) ? hash : tabs[0].id;
  const barRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // On a phone the row scrolls sideways; keep the open tab in view.
  useEffect(() => {
    const list = listRef.current;
    const tab = tabRefs.current[tabs.findIndex((t) => t.id === active)];
    if (!list || !tab || list.scrollWidth <= list.clientWidth) return;
    list.scrollLeft = tab.offsetLeft - list.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  }, [active, tabs]);

  function open(id: string) {
    if (id === active) return;
    window.history.replaceState(null, "", `#${id}`);
    window.dispatchEvent(new Event(TAB_EVENT));
    // If the bar is stuck under the nav, start the new section at its top.
    const bar = barRef.current;
    if (bar && bar.getBoundingClientRect().top <= parseFloat(getComputedStyle(bar).top) + 1) {
      const sentinel = bar.previousElementSibling as HTMLElement | null;
      if (sentinel) window.scrollTo({ top: sentinel.getBoundingClientRect().bottom + window.scrollY - parseFloat(getComputedStyle(bar).top) });
    }
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const i = tabs.findIndex((t) => t.id === active);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const n = (next + tabs.length) % tabs.length;
    open(tabs[n].id);
    tabRefs.current[n]?.focus();
  }

  return (
    <>
      <span className="ds-tabs-top" aria-hidden="true" />
      <div ref={barRef} className="ds-tabs-bar">
        <div ref={listRef} role="tablist" aria-label="Design system" className="ds-tabs" onKeyDown={onKey}>
          {tabs.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={t.id === active}
              aria-controls={`panel-${t.id}`}
              tabIndex={t.id === active ? 0 : -1}
              className="ds-tab"
              onClick={() => open(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} className="ds-panel" hidden={t.id !== active}>
          {t.panel}
        </div>
      ))}
    </>
  );
}
