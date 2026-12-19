"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import { getModel } from "@/lib/models";
import { AUCTION_MS, NO_AWARD_MS, protoClock, rulingDueAt, useAppState, type Job } from "@/lib/store";
import { Empty, Facts, Icon, Loading, Meta, PageHead, Usdg, useNow } from "./ui";
import { SignInDialog } from "./Wallet";
import { StateChip, challengeEndsAt, counts, deadlineAt, duration, escrowState, when, workState } from "./JobView";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "review", label: "Challenge window" },
  { id: "closed", label: "Closed" },
] as const;
type F = (typeof FILTERS)[number]["id"];

function group(j: Job): Exclude<F, "all"> {
  if (j.phase === "auction" || j.phase === "running") return "open";
  if (j.phase === "delivered") return "review";
  return "closed";
}

/** USDG this job still keeps out of the wallet right now. */
function heldNow(j: Job) {
  if (j.phase === "auction") return BigInt(j.budget);
  // After award the part above the winning ceiling is already back.
  if (j.phase === "running") return BigInt(j.budget) - BigInt(j.awardRelease ?? "0");
  if (j.phase === "delivered") return BigInt(j.charge);
  return BigInt(0);
}

function returned(j: Job) {
  if (j.phase === "delivered" || j.phase === "final") return BigInt(j.refund);
  if (j.phase === "running") return BigInt(j.awardRelease ?? "0");
  if (j.phase === "no-award" || j.phase === "cancelled") return BigInt(j.budget);
  return BigInt(0);
}

const n = (v: number) => v.toLocaleString("en-US");

export function Jobs() {
  const s = useAppState();
  const now = useNow(1000);
  const router = useRouter();
  const [filter, setFilter] = useState<F>("all");
  const [signing, setSigning] = useState(false);

  if (!s.hydrated || !now) return <Loading what="jobs" />;

  const head = (
    <PageHead
      title="Jobs"
      actions={
        <Link href="/app/new" className="lp-btn lp-btn-primary">
          <Icon name="plus" />
          New batch
        </Link>
      }
    />
  );

  if (!s.session) {
    return (
      <div className="ap-page">
        {head}
        <Empty
          title="Sign in to see your jobs"
          art="batch-file"
          action={
            <button type="button" className="lp-btn" onClick={() => setSigning(true)}>
              <Icon name="wallet" />
              Sign in with Ethereum
            </button>
          }
        >
          Signing in cannot spend your funds.
        </Empty>
        <SignInDialog open={signing} onClose={() => setSigning(false)} />
      </div>
    );
  }

  if (s.jobs.length === 0) {
    return (
      <div className="ap-page">
        {head}
        <Empty
          title="No jobs yet"
          art="batch-file"
          action={
            <>
              <Link href="/app/new" className="lp-btn lp-btn-primary">
                <Icon name="plus" />
                Start a batch
              </Link>
              <Link href="/app/new?example=1" className="lp-btn">
                Try the example
              </Link>
            </>
          }
        >
          Upload a JSONL file, set a budget, fund it.
        </Empty>
      </div>
    );
  }

  const held = s.jobs.reduce((a, j) => a + heldNow(j), BigInt(0));
  const back = s.jobs.reduce((a, j) => a + returned(j), BigInt(0));
  const open = s.jobs.filter((j) => group(j) === "open").length;
  const review = s.jobs.filter((j) => group(j) === "review").length;
  const countOf = (f: F) => (f === "all" ? s.jobs.length : s.jobs.filter((j) => group(j) === f).length);
  const list = s.jobs.filter((j) => filter === "all" || group(j) === filter);

  function onFilterKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const i = FILTERS.findIndex((f) => f.id === filter);
    const next = FILTERS[(i + (e.key === "ArrowRight" ? 1 : FILTERS.length - 1)) % FILTERS.length];
    setFilter(next.id);
    document.getElementById(`jb-f-${next.id}`)?.focus();
  }

  function openRow(e: MouseEvent<HTMLTableRowElement>, id: string) {
    if ((e.target as HTMLElement).closest("a, button")) return;
    router.push(`/app/jobs/${id}`);
  }

  return (
    <div className="ap-page">
      {head}

      <Facts
        className="jb-facts"
        items={[
          { k: "In escrow", v: <Usdg micro={held} /> },
          { k: "Open", v: open },
          { k: "Challenge window", v: review },
          { k: "Returned", v: <Usdg micro={back} /> },
        ]}
      />

      <section className="ap-sec jb-sec" aria-labelledby="jb-h">
        <div className="ap-sec-head">
          <h2 id="jb-h" className="ap-h2">
            {list.length === 1 ? "1 job" : `${list.length} jobs`}
          </h2>
          <div className="seg jb-filter" role="tablist" aria-label="Filter jobs" onKeyDown={onFilterKey}>
            {FILTERS.map((f) => (
              <button
                key={f.id}
                id={`jb-f-${f.id}`}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                aria-controls="jb-list"
                tabIndex={filter === f.id ? 0 : -1}
                onClick={() => setFilter(f.id)}
              >
                {f.label} <span className="jb-n">{countOf(f.id)}</span>
              </button>
            ))}
          </div>
        </div>

        <div id="jb-list" role="tabpanel" aria-labelledby={`jb-f-${filter}`}>
          {list.length === 0 ? (
            <Empty
              title="Nothing here"
              action={
                <button type="button" className="lp-btn" onClick={() => setFilter("all")}>
                  Show all
                </button>
              }
            >
              No job matches this filter.
            </Empty>
          ) : (
            <div className="ap-table-wrap">
              <table className="ap-table is-stack jb-table">
                <thead>
                  <tr>
                    <th scope="col">Job</th>
                    <th scope="col">Work</th>
                    <th scope="col">Escrow</th>
                    <th scope="col">Deadline</th>
                    <th scope="col" className="r">
                      USDG
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((j) => (
                    <JobRow key={j.id} j={j} now={now} onOpen={openRow} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function JobRow({
  j,
  now,
  onOpen,
}: {
  j: Job;
  now: number;
  onOpen: (e: MouseEvent<HTMLTableRowElement>, id: string) => void;
}) {
  const t = now - j.createdAt;
  const c = counts(j, now);
  const work = workState(j, now);
  const esc = escrowState(j);
  const delivered = j.phase === "delivered" || j.phase === "final";
  const stopped = j.phase === "no-award" || j.phase === "cancelled";

  const workNote =
    j.phase === "auction" ? (
      t < AUCTION_MS ? (
        <Meta icon="clock" label="Bids close in">
          {protoClock(AUCTION_MS - t)}
        </Meta>
      ) : (
        <Meta icon="refund" label="Full refund in">
          {protoClock(NO_AWARD_MS - t)}
        </Meta>
      )
    ) : j.phase === "running" ? (
      <Meta icon="rows" label="Rows accepted">
        {n(c.accepted)} / {n(j.rows)}
      </Meta>
    ) : delivered ? (
      <span className="ap-metas">
        <Meta icon="checkCircle" label="Accepted">
          {n(c.okTotal)}
        </Meta>
        {c.failedTotal > 0 && (
          <Meta icon="warning" label="Failed">
            {n(c.failedTotal)} failed
          </Meta>
        )}
        {c.notRun > 0 && (
          <Meta icon="stop" label="Not run">
            {n(c.notRun)} not run
          </Meta>
        )}
      </span>
    ) : null;

  const escNote =
    j.phase === "delivered" && !j.challenge ? (
      <Meta icon="flag" label="Challenge window left">
        {duration(challengeEndsAt(j) - now)} left
      </Meta>
    ) : j.phase === "delivered" && j.challenge ? (
      <Meta icon="gavel" label="Ruling due in">
        {duration(rulingDueAt(j) - now)} left
      </Meta>
    ) : null;

  return (
    <tr className="is-link" onClick={(e) => onOpen(e, j.id)}>
      <td className="ap-td-main">
        <span className="ap-cell-main">
          <Link href={`/app/jobs/${j.id}`} className="jb-name">
            {getModel(j.model)?.name ?? j.model}
          </Link>
          <span className="ap-metas">
            <span className="ap-id">{j.id}</span>
            <Meta icon="rows" label="Rows">
              {n(j.rows)}
            </Meta>
            <Meta icon="clock" label="Window">
              {j.windowH} h
            </Meta>
          </span>
        </span>
      </td>
      <td data-k="Work">
        <span className="jb-cell">
          <StateChip state={work} />
          {workNote}
          {j.phase === "running" && (
            <span className="ap-meter jb-meter" aria-hidden="true">
              <span style={{ width: "100%", "--v": c.p } as CSSProperties} />
            </span>
          )}
        </span>
      </td>
      <td data-k="Escrow">
        <span className="jb-cell">
          <StateChip state={esc} />
          {escNote}
        </span>
      </td>
      <td data-k="Deadline">
        <span className="jb-cell">
          <span className="num">{stopped ? "None" : when(deadlineAt(j), now)}</span>
          {delivered ? (
            <Meta icon="checkCircle">Met</Meta>
          ) : stopped ? null : (
            <Meta icon="clock" label="Time left">
              {duration(deadlineAt(j) - now)}
            </Meta>
          )}
        </span>
      </td>
      <td className="r" data-k="USDG">
        <span className="jb-cell is-r">
          <span title={delivered ? "Charged" : "Budget"}>
            <span className="sr-only">{delivered ? "Charged " : "Budget "}</span>
            <Usdg micro={delivered ? j.charge : j.budget} className="jb-amt" />
          </span>
          {delivered ? (
            <Meta icon="refund" label="Returned">
              <Usdg micro={j.refund} /> back
            </Meta>
          ) : stopped ? (
            <Meta icon="refund">Returned</Meta>
          ) : (
            <Meta icon="lock">Held</Meta>
          )}
        </span>
      </td>
    </tr>
  );
}
