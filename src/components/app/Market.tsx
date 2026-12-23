"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { WINDOWS_H, type WindowH } from "@/lib/dawnbid";
import { formatRate, isStale, MODELS, WINDOW_FACTOR, type Model } from "@/lib/models";
import { REGIONS, type Region, updateDraft } from "@/lib/store";
import { Empty, Icon, Kv, PageHead } from "./ui";

type SortId = "price" | "providers" | "record";

/** A radio group of buttons with arrow keys, as the landing's deadline picker. */
function Seg<T extends string | number>({
  label,
  options,
  value,
  onChange,
  show = (v) => String(v),
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  show?: (v: T) => string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const i = options.indexOf(value);
  function onKey(e: KeyboardEvent) {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const n = (i + step + options.length) % options.length;
    onChange(options[n]);
    refs.current[n]?.focus();
  }
  return (
    <div className="seg" role="radiogroup" aria-label={label} onKeyDown={onKey}>
      {options.map((o, n) => (
        <button
          key={String(o)}
          ref={(el) => {
            refs.current[n] = el;
          }}
          type="button"
          role="radio"
          aria-checked={value === o}
          tabIndex={value === o ? 0 : -1}
          onClick={() => onChange(o)}
        >
          {show(o)}
        </button>
      ))}
    </div>
  );
}

function SortHead({ id, sort, setSort, children, className = "" }: { id: SortId; sort: SortId; setSort: (s: SortId) => void; children: string; className?: string }) {
  const on = sort === id;
  return (
    <th className={className} aria-sort={on ? (id === "price" ? "ascending" : "descending") : "none"}>
      <button type="button" className={`mk-sort${on ? " is-on" : ""}`} onClick={() => setSort(id)}>
        {children}
        <span aria-hidden="true">{on ? (id === "price" ? "↑" : "↓") : ""}</span>
      </button>
    </th>
  );
}

export function Market() {
  const router = useRouter();
  const [windowH, setWindowH] = useState<WindowH>(6);
  const [region, setRegion] = useState<Region | "Any">("Any");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortId>("price");
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = MODELS.filter(
      (m) =>
        (region === "Any" || m.regions.includes(region)) &&
        (!q || m.name.toLowerCase().includes(q) || m.family.toLowerCase().includes(q) || m.id.includes(q)),
    );
    return [...list].sort((a, b) => {
      if (sort === "providers") return b.providersReady - a.providersReady;
      if (sort === "record") return b.tasks30d - a.tasks30d;
      return a.rateIn + a.rateOut - (b.rateIn + b.rateOut);
    });
  }, [query, region, sort]);

  function start(m: Model) {
    updateDraft({ model: m.id, windowH: m.windows.includes(windowH) ? windowH : m.windows[0] });
    router.push("/app/new");
  }

  const f = WINDOW_FACTOR[windowH];

  return (
    <div className="ap-page">
      <PageHead
        title="Market"
        actions={
          <Link href="/app/new?example=1" className="lp-btn lp-btn-primary">
            <Icon name="file" />
            Try the example file
          </Link>
        }
      />

      <div className="mk-tools">
        <div className="mk-tool">
          <Seg label="Delivery window" options={WINDOWS_H} value={windowH} onChange={setWindowH} show={(w) => `${w} h`} />
        </div>
        <div className="mk-tool">
          <Seg label="Region" options={["Any", ...REGIONS] as const} value={region} onChange={setRegion} />
        </div>
        <div className="mk-tool mk-search">
          <span className="mk-q">
            <input id="mk-q" className="input" type="search" placeholder="Search models" aria-label="Search models" value={query} onChange={(e) => setQuery(e.target.value)} />
          </span>
        </div>
      </div>

      <section className="ap-sec mk-sec" aria-labelledby="mk-title">
        <div className="ap-sec-head">
          <h2 id="mk-title" className="ap-h2">
            {rows.length} {rows.length === 1 ? "model" : "models"}
          </h2>
        </div>

        {rows.length === 0 ? (
          <Empty
            title="No model matches"
            action={
              <button
                type="button"
                className="lp-btn"
                onClick={() => {
                  setQuery("");
                  setRegion("Any");
                }}
              >
                Clear filters
              </button>
            }
          />
        ) : (
          <div className="ap-table-wrap">
            <table className="ap-table is-stack mk-table">
              <caption className="sr-only">Models, rates per million tokens for a {windowH} hour window, and recent record</caption>
              <thead>
                <tr>
                  <th scope="col">Model</th>
                  <SortHead id="price" sort={sort} setSort={setSort} className="r">
                    In / out per 1M
                  </SortHead>
                  <SortHead id="providers" sort={sort} setSort={setSort}>
                    Providers
                  </SortHead>
                  <SortHead id="record" sort={sort} setSort={setSort}>
                    Last 30 days
                  </SortHead>
                  <th scope="col">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => {
                  const stale = isStale(m);
                  const supported = m.windows.includes(windowH);
                  const isOpen = open === m.id;
                  return (
                    <Fragment key={m.id}>
                      <tr className={stale ? "is-stale" : undefined}>
                        <td className="ap-td-main">
                          <button
                            type="button"
                            className="mk-name"
                            aria-expanded={isOpen}
                            aria-controls={`mk-d-${m.id}`}
                            onClick={() => setOpen(isOpen ? null : m.id)}
                          >
                            <span className="mk-chev" aria-hidden="true">
                              ›
                            </span>
                            {m.name}
                          </button>
                          <span className="mk-meta">
                            {Math.round(m.context / 1000)}k context
                          </span>
                        </td>
                        <td className="r" data-k="In / out per 1M">
                          {supported ? (
                            <span className="mk-price num">
                              {formatRate(m.rateIn * f)}
                              <span className="mk-sep"> / </span>
                              {formatRate(m.rateOut * f)}
                              <span className="unit">USDG</span>
                            </span>
                          ) : (
                            <span className="dim">No {windowH} h route</span>
                          )}
                        </td>
                        <td data-k="Providers">
                          <span className="num">{m.providersReady}</span> ready
                        </td>
                        <td data-k="Last 30 days">
                          <span className="num">{m.onTime30d.toFixed(1)}%</span> on time
                          <span className="mk-sub num">{m.tasks30d} jobs</span>
                        </td>
                        <td className="r ap-td-act">
                          {stale ? (
                            <span className="chip chip-warning">
                              <span className="dot" aria-hidden="true" />
                              Rate out of date
                            </span>
                          ) : !supported ? (
                            <button type="button" className="ap-link" onClick={() => setWindowH(m.windows[0])}>
                              Use {m.windows[0]} h
                            </button>
                          ) : (
                            <button type="button" className="lp-btn lp-btn-sm" onClick={() => start(m)}>
                              New batch<span className="sr-only"> with {m.name}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="mk-detail" id={`mk-d-${m.id}`}>
                          <td colSpan={5}>
                            <div className="mk-detail-in">
                              <Kv
                                rows={[
                                  { k: "Model ID", v: <span className="ap-id">{m.id}</span> },
                                  { k: "Revision", v: m.revision },
                                  { k: "Precision", v: "BF16" },
                                ]}
                              />
                              <Kv
                                rows={[
                                  { k: "Max output", v: "4,096 tokens a row" },
                                  { k: "Windows", v: m.windows.map((w) => `${w} h`).join(", ") },
                                  { k: "Regions", v: m.regions.join(", ") },
                                ]}
                              />
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="ap-note mk-foot">
          <Icon name="info" size={14} />
          Rates exclude the 5% fee.
        </p>
      </section>
    </div>
  );
}
