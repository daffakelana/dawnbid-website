"use client";

import Link from "next/link";
import { useState } from "react";
import { getModel } from "@/lib/models";
import { AUCTION_MS, RUN_MS, jobStatus, useAppState, type Job } from "@/lib/store";
import { Empty, Loading, PageHead, Usdg, useNow } from "./ui";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "review", label: "In challenge window" },
  { id: "closed", label: "Closed" },
] as const;
type F = (typeof FILTERS)[number]["id"];

function group(j: Job): Exclude<F, "all"> {
  if (j.phase === "auction" || j.phase === "running") return "open";
  if (j.phase === "delivered") return "review";
  return "closed";
}

function progressOf(j: Job, now: number) {
  if (j.phase === "running") return Math.min(1, (now - j.createdAt - AUCTION_MS) / RUN_MS);
  if (j.phase === "delivered" || j.phase === "final") return 1;
  return 0;
}

export function Jobs() {
  const s = useAppState();
  const now = useNow(1000);
  const [filter, setFilter] = useState<F>("all");

  if (!s.hydrated || !now) return <Loading what="jobs" />;
  const list = s.jobs.filter((j) => filter === "all" || group(j) === filter);

  return (
    <div className="ap-page">
      <PageHead
        label="Jobs"
        title="Your batches"
        actions={
          <Link href="/app/new" className="btn btn-primary">
            New batch
          </Link>
        }
      >
        Every job you funded from this wallet, newest first.
      </PageHead>

      {s.jobs.length === 0 ? (
        <div className="card">
          <Empty
            title="No jobs yet"
            action={
              <Link href="/app/new" className="btn btn-primary">
                Start a batch
              </Link>
            }
          >
            Upload a JSONL file, or use the example file, set a budget and a window, and fund it. The job shows up here
            while providers bid and run it.
          </Empty>
        </div>
      ) : (
        <div className="card">
          <div className="card-head">
            <div className="seg" role="tablist" aria-label="Filter jobs">
              {FILTERS.map((f) => (
                <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)}>
                  {f.label}
                </button>
              ))}
            </div>
            <span className="small muted">
              {list.length} {list.length === 1 ? "job" : "jobs"}
            </span>
          </div>
          {list.length === 0 ? (
            <Empty title="Nothing here" action={<button type="button" className="btn btn-secondary" onClick={() => setFilter("all")}>Show all jobs</button>}>
              No job matches this filter.
            </Empty>
          ) : (
            <ul className="jb-list">
              {list.map((j) => {
                const p = progressOf(j, now);
                return (
                  <li key={j.id}>
                    <Link href={`/app/jobs/${j.id}`} className="jb-row">
                      <span className="jb-main">
                        <span className="jb-name">{getModel(j.model)?.name ?? j.model}</span>
                        <span className="small muted">
                          <span className="mono">{j.id}</span> · {j.fileName} · {new Date(j.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </span>
                      <span className="jb-rows small">
                        <span>
                          <span className="num">{j.rows.toLocaleString("en-US")}</span> rows · {j.windowH}h window
                        </span>
                        <span className="jb-bar" aria-hidden="true">
                          <span style={{ width: `${p * 100}%` }} />
                        </span>
                      </span>
                      <span className="jb-money">
                        {j.phase === "delivered" || j.phase === "final" ? (
                          <>
                            <span className="small muted">Charged</span>
                            <Usdg micro={j.charge} />
                          </>
                        ) : j.phase === "no-award" || j.phase === "cancelled" ? (
                          <>
                            <span className="small muted">Refunded</span>
                            <Usdg micro={j.budget} />
                          </>
                        ) : (
                          <>
                            <span className="small muted">Held</span>
                            <Usdg micro={j.budget} />
                          </>
                        )}
                      </span>
                      <span className="jb-status">
                        <span
                          className={`chip ${group(j) === "open" ? "chip-pink" : group(j) === "review" ? (j.challenge ? "chip-warning" : "chip-success") : "chip-neutral"}`}
                        >
                          {jobStatus(j, now)}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
