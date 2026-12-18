"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { WINDOWS_H, type WindowH } from "@/lib/dawnbid";
import { formatRate, isStale, MODELS, WINDOW_FACTOR, type Model } from "@/lib/models";
import { REGIONS, type Region, updateDraft } from "@/lib/store";
import { Empty, PageHead } from "./ui";

const SORTS = [
  { id: "cheapest", label: "Cheapest" },
  { id: "providers", label: "Most providers" },
  { id: "record", label: "Most finished" },
] as const;
type SortId = (typeof SORTS)[number]["id"];

function ageLabel(min: number) {
  if (min < 60) return `${min} min ago`;
  return `${Math.floor(min / 60)} h ago`;
}

export function Market() {
  const router = useRouter();
  const [windowH, setWindowH] = useState<WindowH>(6);
  const [region, setRegion] = useState<Region | "all">("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortId>("cheapest");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = MODELS.filter(
      (m) =>
        (region === "all" || m.regions.includes(region)) &&
        (!q || m.name.toLowerCase().includes(q) || m.family.toLowerCase().includes(q) || m.id.includes(q)),
    );
    return list.sort((a, b) => {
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
      <PageHead label="Market" title="Models and current rates">
        Rates are what providers accepted in recent auctions, per 1M tokens. Your own job gets fresh
        bids. A longer delivery window usually costs less.
      </PageHead>

      <div className="mk-tools">
        <div className="mk-tool">
          <span className="field-label" id="mk-window">
            Delivery window
          </span>
          <div className="seg" role="radiogroup" aria-labelledby="mk-window">
            {WINDOWS_H.map((w) => (
              <button
                key={w}
                type="button"
                role="radio"
                aria-checked={windowH === w}
                onClick={() => setWindowH(w)}
              >
                {w}h
              </button>
            ))}
          </div>
        </div>
        <div className="mk-tool">
          <span className="field-label" id="mk-region">
            Region
          </span>
          <div className="seg" role="radiogroup" aria-labelledby="mk-region">
            {(["all", ...REGIONS] as const).map((r) => (
              <button key={r} type="button" role="radio" aria-checked={region === r} onClick={() => setRegion(r)}>
                {r === "all" ? "Any" : r}
              </button>
            ))}
          </div>
        </div>
        <div className="mk-tool mk-search">
          <label className="field-label" htmlFor="mk-q">
            Search
          </label>
          <input
            id="mk-q"
            className="input"
            placeholder="Model or family"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="card mk-card">
        <div className="card-head">
          <div className="seg" role="tablist" aria-label="Sort models">
            {SORTS.map((s) => (
              <button key={s.id} type="button" role="tab" aria-selected={sort === s.id} onClick={() => setSort(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
          <span className="small muted">
            {rows.length} of {MODELS.length} models · example data
          </span>
        </div>

        {rows.length === 0 ? (
          <Empty
            title="No model matches"
            action={
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setQuery("");
                  setRegion("all");
                }}
              >
                Clear filters
              </button>
            }
          >
            Nothing fits &ldquo;{query || region}&rdquo;. Try another region or clear the search.
          </Empty>
        ) : (
          <ul className="mk-list">
            <li className="mk-row mk-row-head" aria-hidden="true">
              <span>Model</span>
              <span className="r">Input / 1M</span>
              <span className="r">Output / 1M</span>
              <span>Ready routes</span>
              <span>Last 30 days</span>
              <span />
            </li>
            {rows.map((m) => {
              const stale = isStale(m);
              const supported = m.windows.includes(windowH);
              return (
                <li key={m.id} className={`mk-row ${stale ? "is-stale" : ""}`}>
                  <div className="mk-model">
                    <span className="mk-name">{m.name}</span>
                    <span className="mk-meta small">
                      {m.family} · <span className="mono">{m.revision}</span> · {Math.round(m.context / 1000)}k context
                    </span>
                  </div>
                  <div className="mk-price r">
                    <span className="mk-cap">Input / 1M</span>
                    <span className="num">{supported ? formatRate(m.rateIn * f) : "n/a"}</span>
                  </div>
                  <div className="mk-price r">
                    <span className="mk-cap">Output / 1M</span>
                    <span className="num">{supported ? formatRate(m.rateOut * f) : "n/a"}</span>
                  </div>
                  <div className="mk-routes">
                    <span className="mk-cap">Ready routes</span>
                    <span>
                      <span className="num">{m.providersReady}</span> {m.providersReady === 1 ? "provider" : "providers"}
                    </span>
                    <span className="small muted">{m.regions.join(", ")}</span>
                  </div>
                  <div className="mk-record">
                    <span className="mk-cap">Last 30 days</span>
                    <span>
                      <span className="num">{m.tasks30d}</span> tasks
                    </span>
                    <span className="small muted num">{m.onTime30d.toFixed(1)}% on time</span>
                  </div>
                  <div className="mk-act">
                    {stale ? (
                      <span className="chip chip-warning" title={`Rate confirmed ${ageLabel(m.rateAgeMin)}`}>
                        Stale rate, {ageLabel(m.rateAgeMin)}
                      </span>
                    ) : !supported ? (
                      <span className="small muted">
                        No {windowH}h route. From {m.windows[0]}h.
                      </span>
                    ) : (
                      <button type="button" className="btn btn-secondary" onClick={() => start(m)}>
                        New batch
                        <span className="sr-only"> with {m.name}</span>
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <p className="help mk-foot">
        A rate turns stale when no provider has confirmed it for an hour, so it cannot be booked from
        here. Windows: 1, 6, 12, 24, 48 or 72 hours. Prices are in USDG; network gas is paid in ETH.
      </p>
    </div>
  );
}
