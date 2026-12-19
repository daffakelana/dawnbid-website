"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { downloadText, parseBatch, retryBatch, sampleOutput, sha256 } from "@/lib/jsonl";
import { getModel } from "@/lib/models";
import { providerHref } from "@/lib/providerRecord";
import {
  AUCTION_MS,
  CHAIN_ID,
  CHAIN_NAME,
  CHALLENGE_MS,
  KEEP_FILES_MS,
  LEASE_ROWS,
  NO_AWARD_MS,
  PACK_SHARE,
  QUEUE_SHARE,
  SPEED,
  cancelJob,
  deliverAt,
  endChallengeWindow,
  estimateFor,
  failedPositions,
  fileChallenge,
  formatMicro,
  minutesLabel,
  protoClock,
  rankOffers,
  rowsDone,
  ruleChallenge,
  rulingDueAt,
  runTime,
  short,
  skipToTimeout,
  startAt,
  stopBill,
  stopJob,
  updateDraft,
  useAppState,
  type Entry,
  type Job,
  type OfferRec,
} from "@/lib/store";
import { CopyText, Dialog, Empty, Facts, Icon, Kv, Loading, Meta, PageHead, Section, Usdg, useNow, type IconName } from "./ui";
import { SignInDialog } from "./Wallet";

/** A short label led by an icon, for table and list labels. */
function K({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <span className="jv-k">
      <Icon name={icon} size={14} />
      {children}
    </span>
  );
}

/** A provider name that opens its public record. */
function Prov({ name, className = "" }: { name: string; className?: string }) {
  const href = providerHref(name);
  return href ? (
    <Link href={href} className={`jv-prov-link ${className}`}>
      {name}
    </Link>
  ) : (
    <span className={className}>{name}</span>
  );
}

/** One short note line led by an info (or other) icon. */
function Note({ icon = "info", className = "", children }: { icon?: IconName; className?: string; children: ReactNode }) {
  return (
    <p className={`ap-note jv-note ${className}`}>
      <Icon name={icon} size={14} />
      <span>{children}</span>
    </p>
  );
}

/* ==========================================================================
   Shared job helpers (the jobs list uses them too)
   ========================================================================== */

export type Tone = "neutral" | "success" | "warning";
export type StateWord = { word: string; tone: Tone };

const ZERO = BigInt(0);
const B = (v: string | number | bigint) => BigInt(v);

/** Share of the file's rows done, 0 to 1. A stop freezes it at the cutoff. */
export function runProgress(j: Job, now: number) {
  return j.rows ? rowsDone(j, now) / j.rows : 0;
}

/** Execution state, kept apart from the money (whitepaper section 9). */
export function workState(j: Job, now: number): StateWord {
  switch (j.phase) {
    case "auction":
      return { word: now - j.createdAt < AUCTION_MS ? "Bidding" : "Waiting", tone: "neutral" };
    case "running": {
      const t = runTime(j, now);
      return { word: j.stop || t > PACK_SHARE ? "Packaging" : t < QUEUE_SHARE ? "Queued" : "Running", tone: "neutral" };
    }
    case "delivered":
    case "final":
      if (j.stop) return { word: "Stopped", tone: "neutral" };
      // Outcome words from whitepaper §10.
      return j.failedIds.length ? { word: "Partial", tone: "warning" } : { word: "Complete", tone: "neutral" };
    case "no-award":
      return { word: "Not run", tone: "neutral" };
    case "cancelled":
      return { word: j.stop ? "Stopped" : "Cancelled", tone: "neutral" };
  }
}

/** Escrow state of the hold. */
export function escrowState(j: Job): StateWord {
  switch (j.phase) {
    case "auction":
      return { word: "Bidding", tone: "neutral" };
    case "running":
      return { word: "Active", tone: "neutral" };
    case "delivered":
      return j.challenge ? { word: "Disputed", tone: "warning" } : { word: "Charge proposed", tone: "neutral" };
    case "final":
      // Section 9: 72 h with no ruling moves the job to Refunded, not Settled.
      return j.ruling?.kind === "timeout" ? { word: "Refunded", tone: "neutral" } : { word: "Settled", tone: "success" };
    case "no-award":
    case "cancelled":
      return { word: "Refunded", tone: "neutral" };
  }
}

export function StateChip({ state }: { state: StateWord }) {
  return (
    <span className={`chip chip-${state.tone}`}>
      <span className="dot" aria-hidden="true" />
      {state.word}
    </span>
  );
}

export const deliveredAt = deliverAt;
export const deadlineAt = (j: Job) => j.createdAt + j.windowH * 3_600_000;
export const challengeEndsAt = (j: Job) => deliveredAt(j) + CHALLENGE_MS;

/** "14:05" today, "Sun 14:05" on another day. */
export function when(ms: number, now = Date.now()) {
  const d = new Date(ms);
  const same = d.toDateString() === new Date(now).toDateString();
  const time = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return same ? time : `${d.toLocaleDateString("en-US", { weekday: "short" })} ${time}`;
}

export function duration(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60_000));
  const h = Math.floor(m / 60);
  return h ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
}

function tPlus(sec: number) {
  return `T + ${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
}

const n = (v: number) => v.toLocaleString("en-US");
const plain = (micro: string | bigint) => formatMicro(micro).replace(/,/g, "");

/** Rows done so far, in file order. After a stop the totals cover only the rows before the cutoff. */
export function counts(j: Job, now: number) {
  const row = rowsDone(j, now);
  const failed = failedPositions(j).filter((k) => k < row).length;
  const failedTotal = j.failedIds.length;
  const end = j.stop ? j.stop.row : j.rows;
  return {
    p: j.rows ? row / j.rows : 0,
    row,
    accepted: row - failed,
    failed,
    okTotal: end - failedTotal,
    failedTotal,
    notRun: j.rows - end,
  };
}

/** Section 8 reconciliation: hold, winning ceiling, charge and what comes back. */
function money(j: Job) {
  const winner = j.offers.find((o) => o.id === j.winner) ?? null;
  const budget = B(j.budget);
  const ceiling = winner ? (B(winner.maxBill) < budget ? B(winner.maxBill) : budget) : null;
  const charge = B(j.charge);
  const above = ceiling === null ? null : budget - ceiling;
  const under = ceiling === null ? null : ceiling - charge;
  return { winner, ceiling, above, under, split: under !== null && under >= ZERO };
}

/* ==========================================================================
   Page
   ========================================================================== */

export function JobView({ id }: { id: string }) {
  const s = useAppState();
  const now = useNow(250);
  const router = useRouter();
  const [tab, setTab] = useState<"track" | "results" | null>(null);
  const [signing, setSigning] = useState(false);
  const [challenging, setChallenging] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [stopping, setStopping] = useState(false);

  if (!s.hydrated || !now) return <Loading what="job" />;

  if (!s.session) {
    return (
      <div className="ap-page">
        <PageHead title="Job" />
        <Empty
          title="Owned by the funding wallet"
          art="batch-file"
          action={
            <button type="button" className="lp-btn lp-btn-primary" onClick={() => setSigning(true)}>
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

  const job = s.jobs.find((j) => j.id === id);
  if (!job) {
    return (
      <div className="ap-page">
        <PageHead title="Job not found" />
        <Empty
          title={`No job called ${id}`}
          art="batch-file"
          action={
            <Link href="/app/jobs" className="lp-btn lp-btn-primary">
              See your jobs
            </Link>
          }
        >
          Jobs live in this browser only.
        </Empty>
      </div>
    );
  }

  const hasResults = job.phase === "delivered" || job.phase === "final";
  const active = hasResults ? (tab ?? "results") : "track";
  const ledger = s.ledger.filter((e) => e.jobId === job.id);
  const files = makeFiles(job, ledger);
  const theJob = job;

  async function retryFailed() {
    if (retrying) return;
    setRetrying(true);
    const text = retryBatch(
      theJob.failedIds.map((f) => f.id),
      theJob.model,
    );
    const batch = await parseBatch(`${theJob.id}-retry.jsonl`, text);
    // Suggest twice the market estimate, at least 0.01 USDG. Unused budget comes back anyway.
    const est = estimateFor(theJob.model, theJob.windowH, batch.inputTokens, batch.maxOutputTokens) ?? BigInt(10_000);
    const suggested = est * BigInt(2) > BigInt(10_000) ? est * BigInt(2) : BigInt(10_000);
    updateDraft({
      batch,
      source: "retry",
      model: theJob.model,
      windowH: theJob.windowH,
      budget: plain(suggested),
      regions: theJob.regions,
    });
    router.push("/app/new");
  }

  function onTabKey(e: KeyboardEvent<HTMLDivElement>) {
    if (!hasResults || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    const next = active === "track" ? "results" : "track";
    setTab(next);
    document.getElementById(`jv-tab-${next}`)?.focus();
  }

  return (
    <div className="ap-page">
      <PageHead
        title={getModel(job.model)?.name ?? job.model}
        dim={`${n(job.rows)} rows, ${job.windowH} h window.`}
        context={
          <span className="jv-states">
            <span className="jv-state" title="Work">
              <Icon name="cpu" />
              <span className="sr-only">Work: </span>
              <StateChip state={workState(job, now)} />
            </span>
            <span className="jv-state" title="Escrow">
              <Icon name="lock" />
              <span className="sr-only">Escrow: </span>
              <StateChip state={escrowState(job)} />
            </span>
            <CopyText value={job.id} label="job ID" />
          </span>
        }
      />

      <div className="ap-cols jv-band">
        <div className="jv-band-main">
          <Now
            job={job}
            now={now}
            files={files}
            onChallenge={() => setChallenging(true)}
            onStop={() => setStopping(true)}
            onRetry={retryFailed}
            retrying={retrying}
          />
          <BandFacts job={job} now={now} />
        </div>
        <aside className="ap-side" aria-label="Your money">
          <MoneyBox job={job} now={now} />
        </aside>
      </div>

      <div className="seg jv-tabs" role="tablist" aria-label="Job views" onKeyDown={onTabKey}>
        <button
          type="button"
          role="tab"
          id="jv-tab-track"
          aria-selected={active === "track"}
          aria-controls="jv-panel"
          tabIndex={active === "track" ? 0 : -1}
          onClick={() => setTab("track")}
        >
          Track
        </button>
        <button
          type="button"
          role="tab"
          id="jv-tab-results"
          aria-selected={active === "results"}
          aria-controls="jv-panel"
          tabIndex={active === "results" ? 0 : -1}
          disabled={!hasResults}
          title={hasResults ? undefined : "Results open after delivery"}
          onClick={() => setTab("results")}
        >
          Results
        </button>
      </div>

      <div id="jv-panel" role="tabpanel" aria-labelledby={`jv-tab-${active}`} key={active} className="jv-panel">
        {active === "track" ? (
          <Track job={job} now={now} ledger={ledger} />
        ) : (
          <Results
            job={job}
            now={now}
            files={files}
            onChallenge={() => setChallenging(true)}
            onReceipt={() => setReceiptOpen(true)}
            onRetry={retryFailed}
            retrying={retrying}
          />
        )}
      </div>

      {/* Kept mounted so closing hands focus back to the button that opened it. */}
      <Dialog open={challenging} onClose={() => setChallenging(false)} title="Challenge the charge">
        <ChallengeForm
          onCancel={() => setChallenging(false)}
          onSubmit={(reason, rows) => {
            fileChallenge(job.id, reason, rows);
            setChallenging(false);
          }}
        />
      </Dialog>

      <Dialog open={stopping && job.phase === "running" && !job.stop} onClose={() => setStopping(false)} title="Stop this job?">
        <StopBody
          job={job}
          now={now}
          onCancel={() => setStopping(false)}
          onStop={() => {
            stopJob(job.id);
            setStopping(false);
          }}
        />
      </Dialog>

      <Dialog open={receiptOpen} onClose={() => setReceiptOpen(false)} title="Signed receipt" wide>
        <div className="ap-stack">
          <div className="ap-ink">
            <div className="ap-ink-head">
              <span className="ap-id">{job.id}-receipt.json</span>
              <span>Provider signed</span>
            </div>
            <div className="ap-ink-body rs-receipt">
              <pre>{JSON.stringify(files.receipt(), null, 2)}</pre>
            </div>
          </div>
          <div className="ap-actions is-end">
            <button type="button" className="lp-btn" onClick={() => setReceiptOpen(false)}>
              Close
            </button>
            <button type="button" className="lp-btn lp-btn-primary" onClick={files.receiptFile}>
              <Icon name="download" />
              Download receipt
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

/* ---------- Stop: live preview of what the cutoff bills ---------- */

function StopBody({ job, now, onCancel, onStop }: { job: Job; now: number; onCancel: () => void; onStop: () => void }) {
  const bill = stopBill(job, rowsDone(job, now));
  const rows = (v: number) => (
    <>
      {n(v)} <span className="dim">rows</span>
    </>
  );
  return (
    <div className="ap-stack">
      <Kv
        rows={[
          { k: <K icon="checkCircle">Accepted so far</K>, v: rows(bill.accepted) },
          { k: <K icon="stop">Not run</K>, v: rows(bill.notRun) },
          { k: <K icon="receipt">Charge</K>, v: <Usdg micro={bill.charge} /> },
          { k: <K icon="refund">Returned</K>, v: <Usdg micro={bill.refund} /> },
        ]}
      />
      <Note>Only rows done before the stop are billed. You can't undo it.</Note>
      <div className="ap-actions is-end">
        <button type="button" className="lp-btn" onClick={onCancel}>
          Keep running
        </button>
        <button type="button" className="lp-btn lp-btn-danger" onClick={onStop}>
          <Icon name="stop" />
          Stop job
        </button>
      </div>
    </div>
  );
}

/* ---------- The one sentence that says where things stand ---------- */

function Now({
  job,
  now,
  files,
  onChallenge,
  onStop,
  onRetry,
  retrying,
}: {
  job: Job;
  now: number;
  files: Files;
  onChallenge: () => void;
  onStop: () => void;
  onRetry: () => void;
  retrying: boolean;
}) {
  const t = now - job.createdAt;
  const m = money(job);
  const c = counts(job, now);
  const swapped = job.replacement && c.row >= job.replacement.atRow;
  const provider = swapped ? job.replacement!.to : m.winner?.provider;
  const failed = job.failedIds.length;
  const retry =
    failed > 0 ? (
      <button type="button" className="lp-btn" onClick={onRetry} disabled={retrying}>
        <Icon name="retry" />
        {retrying ? "Preparing" : `Retry ${failed} failed`}
      </button>
    ) : null;
  const download = (
    <button type="button" className="lp-btn lp-btn-primary" onClick={files.results}>
      <Icon name="download" />
      Download results
    </button>
  );

  let title: ReactNode;
  let text: ReactNode = null;
  let actions: ReactNode = null;

  switch (job.phase) {
    case "auction":
      if (t < AUCTION_MS) {
        title = (
          <>
            Providers are bidding. <span className="dim">Closes in {protoClock(AUCTION_MS - t)}.</span>
          </>
        );
        actions = (
          <button type="button" className="lp-btn" onClick={() => cancelJob(job.id)}>
            <Icon name="refund" />
            Cancel for a full refund
          </button>
        );
      } else {
        title = (
          <>
            No eligible bid yet. <span className="dim">Full refund in {protoClock(NO_AWARD_MS - t)}.</span>
          </>
        );
      }
      break;
    case "running":
      if (job.stop) {
        title = (
          <>
            Stopped at row {n(job.stop.row)}. <span className="dim">Packaging {n(c.accepted)} rows.</span>
          </>
        );
      } else {
        title = (
          <>
            {provider} is running your rows. <span className="dim">{Math.floor(c.p * 100)}% done.</span>
          </>
        );
        if (c.row < job.rows)
          actions = (
            <button type="button" className="lp-btn" onClick={onStop}>
              <Icon name="stop" />
              Stop
            </button>
          );
      }
      break;
    case "delivered":
      if (job.challenge) {
        title = (
          <>
            Challenge open. <span className="dim">Ruling by {when(rulingDueAt(job), now)}.</span>
          </>
        );
        text = "No ruling by then: the held charge comes back.";
        actions = (
          <>
            {download}
            {retry}
          </>
        );
      } else {
        title = (
          <>
            Results are ready. <span className="dim">Check by {when(challengeEndsAt(job), now)}.</span>
          </>
        );
        actions = (
          <>
            {download}
            <button type="button" className="lp-btn" onClick={onChallenge}>
              <Icon name="flag" />
              Challenge
            </button>
            {retry}
          </>
        );
      }
      break;
    case "final":
      title =
        job.ruling?.kind === "timeout" ? (
          <>
            Refunded. <span className="dim">No ruling in 72 h, nothing charged.</span>
          </>
        ) : job.ruling?.kind === "corrected" ? (
          <>
            Settled after review. <span className="dim">{job.ruling.reason}</span>
          </>
        ) : job.ruling ? (
          <>
            Settled after review. <span className="dim">The bill stands.</span>
          </>
        ) : (
          <>
            Settled. <span className="dim">Escrow is empty.</span>
          </>
        );
      actions = (
        <>
          {download}
          {retry}
        </>
      );
      break;
    case "no-award":
    case "cancelled":
      title =
        job.phase === "cancelled" ? (
          <>
            {job.stop ? "Stopped" : "Cancelled"}. <span className="dim">Nothing charged.</span>
          </>
        ) : (
          <>
            No provider took it. <span className="dim">Nothing charged.</span>
          </>
        );
      if (job.phase === "no-award") text = "A longer window or higher budget gets more bids.";
      if (job.stop) text = "No row finished before the stop.";
      actions = (
        <Link href="/app/new" className="lp-btn lp-btn-primary">
          <Icon name="plus" />
          New batch
        </Link>
      );
      break;
  }

  if (job.stop && (job.phase === "delivered" || job.phase === "final"))
    text = `Stopped at row ${n(job.stop.row)}. ${n(c.notRun)} rows not run, not billed.`;

  return (
    <div className="jv-now">
      <p className="jv-now-title">{title}</p>
      {text && <p className="jv-now-text">{text}</p>}
      {actions && <div className="ap-actions jv-now-actions">{actions}</div>}
    </div>
  );
}

function BandFacts({ job, now }: { job: Job; now: number }) {
  const c = counts(job, now);
  const m = money(job);
  const awarded =
    !!m.winner &&
    (job.phase === "running" || job.phase === "delivered" || job.phase === "final" || (job.phase === "cancelled" && !!job.stop));
  const swapped = job.replacement && c.row >= job.replacement.atRow;
  const provider = !awarded ? null : swapped ? job.replacement!.to : m.winner!.provider;
  const delivered = job.phase === "delivered" || job.phase === "final";
  const stopped = job.phase === "no-award" || job.phase === "cancelled";
  const later = <span className="dim">{stopped ? "None" : "At award"}</span>;

  return (
    <Facts
      className="jv-facts"
      items={[
        {
          k: "Accepted",
          v: (
            <>
              {n(c.accepted)}
              <span className="unit">of {n(job.rows)}</span>
            </>
          ),
        },
        { k: "Failed", v: n(c.failed) },
        { k: swapped ? `After ${job.replacement!.from}` : "Provider", v: provider ? <Prov name={provider} /> : later },
        {
          k: delivered ? "Delivered" : "Due",
          v: delivered
            ? when(deliveredAt(job), now)
            : awarded && !stopped
              ? when(job.stop ? deliveredAt(job) : job.createdAt + m.winner!.deliveryMin * 60_000, now)
              : later,
        },
        { k: "Deadline", v: when(deadlineAt(job), now) },
      ]}
    />
  );
}

/* ---------- Money summary: hold = charge + returned ---------- */

function MoneyBox({ job, now }: { job: Job; now: number }) {
  const delivered = job.phase === "delivered" || job.phase === "final";
  const sw = (cls: string, label: string) => (
    <>
      <span className={`jv-sw ${cls}`} aria-hidden="true" />
      {label}
    </>
  );
  const locked = { k: <K icon="lock">Locked</K>, v: <Usdg micro={job.budget} /> };
  let rows: { k: ReactNode; v: ReactNode }[];
  let note: ReactNode = null;

  if (delivered) {
    rows = [
      { k: sw("is-prov", "Provider"), v: <Usdg micro={job.credit} /> },
      { k: sw("is-fee", "Fee, 5%"), v: <Usdg micro={job.fee} /> },
      { k: sw("is-back", "Returned"), v: <Usdg micro={job.refund} /> },
      locked,
    ];
    if (job.phase === "delivered")
      note = (
        <Note icon="lock" className="jv-money-note">
          {job.challenge
            ? `Charge held for review, at most until ${when(rulingDueAt(job), now)}.`
            : `Charge held until ${when(challengeEndsAt(job), now)}.`}
        </Note>
      );
    else if (job.ruling)
      note = (
        <Note icon="gavel" className="jv-money-note">
          {job.ruling.kind === "timeout" ? "No ruling in 72 h. Charge returned." : `Proposed ${formatMicro(job.ruling.before.charge)}, after review ${formatMicro(job.charge)}.`}
        </Note>
      );
  } else if (job.phase === "running" && job.mode === "now") {
    rows = [
      { k: "Charged", v: <Usdg micro="0" /> },
      { k: <K icon="lock">Held, quoted max</K>, v: <Usdg micro={job.budget} /> },
    ];
    note = (
      job.stop ? <Note className="jv-money-note">Only rows before the stop are billed.</Note> : null
    );
  } else if (job.phase === "running") {
    rows = [
      { k: <K icon="refund">Back at award</K>, v: <Usdg micro={job.awardRelease ?? "0"} /> },
      { k: "Charged", v: <Usdg micro="0" /> },
      { k: <K icon="lock">Held, ceiling</K>, v: <Usdg micro={(BigInt(job.budget) - BigInt(job.awardRelease ?? "0")).toString()} /> },
    ];
    note = (
      job.stop ? <Note className="jv-money-note">Only rows before the stop are billed.</Note> : null
    );
  } else if (job.phase === "auction") {
    rows = [
      { k: "Ceiling", v: <span className="dim">At award</span> },
      { k: "Charged", v: <Usdg micro="0" /> },
      { k: <K icon="lock">Held</K>, v: <Usdg micro={job.budget} /> },
    ];
  } else {
    rows = [
      { k: "Charged", v: <Usdg micro="0" /> },
      { k: <K icon="refund">Returned</K>, v: <Usdg micro={job.budget} /> },
      locked,
    ];
  }

  const budget = Number(job.budget) || 1;
  return (
    <div className="ap-box jv-money">
      <div className="ap-box-head">
        <h2 className="ap-h3">Your money</h2>
        <span className="ap-note">USDG</span>
      </div>
      {delivered && (
        <div className="jv-split" aria-hidden="true">
          <span className="is-prov" style={{ flexGrow: Number(job.credit) / budget }} />
          <span className="is-fee" style={{ flexGrow: Number(job.fee) / budget }} />
          <span className="is-back" style={{ flexGrow: Number(job.refund) / budget }} />
        </div>
      )}
      <Kv rows={rows} total />
      {note}
      <div className="jv-money-tx" title="Funding transaction">
        <Icon name="chain" size={14} />
        <span className="sr-only">Funding transaction</span>
        <CopyText value={job.fundTx} display={short(job.fundTx, 10, 6)} label="funding transaction" />
      </div>
    </div>
  );
}

/* ==========================================================================
   Track
   ========================================================================== */

function Track({ job, now, ledger }: { job: Job; now: number; ledger: Entry[] }) {
  const t = now - job.createdAt;
  const closed = job.phase !== "auction" || t >= AUCTION_MS;
  return (
    <>
      {job.phase === "auction" && (
        <Section
          id="jv-auc"
          title={t < AUCTION_MS ? "Auction." : "Award."}
          dim={t < AUCTION_MS ? "Sealed until T + 02:00." : "Bids opened."}
          aside={<Meta icon="clock">Demo, {SPEED}x speed</Meta>}
        >
          <AuctionInk job={job} t={t} />
        </Section>
      )}
      {job.phase === "running" && (
        <Section id="jv-run" title="Run" aside={<Meta icon="clock">Demo speed</Meta>}>
          <RunInk job={job} now={now} />
        </Section>
      )}
      {job.mode === "now" ? (
        <Section id="jv-book" title="Booking." dim="Fixed price, no auction.">
          <Booking job={job} />
        </Section>
      ) : (
        closed &&
        (job.phase !== "cancelled" || job.stop) && (
          <Section id="jv-bids" title="Bids." dim="Lowest eligible max bill wins.">
            <BidTable job={job} />
          </Section>
        )
      )}
      <Section id="jv-hist" title="History">
        <History job={job} now={now} ledger={ledger} />
      </Section>
      <Section id="jv-det" title="Details">
        <div className="ap-two">
          <Kv
            rows={[
              { k: <K icon="file">File</K>, v: job.fileName },
              { k: <K icon="shield">Digest</K>, v: <span className="ap-id">{short(job.digest, 10, 6)}</span> },
              { k: <K icon="globe">Regions</K>, v: job.regions.length ? job.regions.join(", ") : "Any" },
            ]}
          />
          <Kv
            rows={[
              { k: <K icon="server">Replacement</K>, v: job.allowReplace ? "Allowed" : "Off" },
              job.mode === "now"
                ? { k: <K icon="play">Booking</K>, v: "Book now" }
                : { k: <K icon="refund">No award by</K>, v: "T + 05:00" },
              { k: <K icon="chain">Network</K>, v: `${CHAIN_NAME}, ${CHAIN_ID}` },
            ]}
          />
        </div>
      </Section>
    </>
  );
}

function AuctionInk({ job, t }: { job: Job; t: number }) {
  const open = t < AUCTION_MS;
  const span = open ? AUCTION_MS : NO_AWARD_MS - AUCTION_MS;
  const gone = open ? t : t - AUCTION_MS;
  const frac = Math.min(1, Math.max(0, gone / span));
  const bidsIn = job.offers
    .filter((o) => (o.arrivesAtSec * 1000) / SPEED <= t)
    .sort((a, b) => a.arrivesAtSec - b.arrivesAtSec);
  return (
    <div className="ap-ink jv-ink">
      <div className="ap-ink-head">
        <span>{open ? "Sealed auction" : "Award window"}</span>
        <span className="num">
          {bidsIn.length} sealed {bidsIn.length === 1 ? "bid" : "bids"}
        </span>
      </div>
      <div className="ap-ink-body">
        <div className="jv-clock">
          <span className="jv-clock-k">{open ? "Bids close in" : "Full refund in"}</span>
          <span className="jv-clock-v num">{protoClock((open ? AUCTION_MS : NO_AWARD_MS) - t)}</span>
        </div>
        <div className="jv-ink-bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${frac})` }} />
        </div>
        <ol className="jv-log" aria-label="Auction log">
          <li>
            <span className="jv-log-t">T + 00:00</span>
            <span>
              Locked <span className="num">{formatMicro(job.budget)}</span> USDG
            </span>
          </li>
          {bidsIn.map((o) => (
            <li key={o.id} className="is-in">
              <span className="jv-log-t">{tPlus(o.arrivesAtSec)}</span>
              <span>Bid {o.seq} sealed</span>
            </li>
          ))}
          <li className="is-wait">
            <span className="jv-log-t">{open ? `T + ${protoClock(t)}` : "T + 02:00"}</span>
            <span>{open ? "Waiting for bids" : "Opened. None eligible."}</span>
          </li>
        </ol>
      </div>
    </div>
  );
}

function RunInk({ job, now }: { job: Job; now: number }) {
  const c = counts(job, now);
  const winner = job.offers.find((o) => o.id === job.winner);
  const leases = Math.ceil(job.rows / LEASE_ROWS);
  const leaseNow = job.stop
    ? Math.max(1, Math.ceil(job.stop.row / LEASE_ROWS))
    : Math.min(leases, Math.floor(c.row / LEASE_ROWS) + 1);
  const failedIdx = job.failedIds.map((f) => job.ids.indexOf(f.id));
  const from = Math.max(1, leaseNow - 5);
  const pad = String(leases).length;
  const lines: ReactNode[] = [];
  for (let i = from; i <= leaseNow; i++) {
    const a = (i - 1) * LEASE_ROWS;
    const b = Math.min(i * LEASE_ROWS, job.stop ? job.stop.row : job.rows);
    const running = !job.stop && i === leaseNow && c.p < 1;
    const bad = failedIdx.filter((k) => k >= a && k < b).length;
    const swap = job.replacement;
    const prov = swap && a >= swap.atRow ? swap.to : winner?.provider;
    if (swap && a >= swap.atRow && a - LEASE_ROWS < swap.atRow) {
      lines.push(
        <li key={`swap-${i}`} className="is-note">
          <span className="jv-log-t">row {n(swap.atRow)}</span>
          <span>
            {swap.to} took over from {swap.from}, same rates or lower.
          </span>
        </li>,
      );
    }
    lines.push(
      <li key={i} className={running ? "is-wait" : "is-in"}>
        <span className="jv-log-t">
          lease {String(i).padStart(pad, "0")}/{leases}
        </span>
        <span>
          rows {a + 1}-{b} · {prov} · {running ? "running" : `${b - a - bad} accepted${bad ? `, ${bad} failed` : ""}`}
        </span>
      </li>,
    );
  }
  if (job.stop)
    lines.push(
      <li key="stop" className="is-note">
        <span className="jv-log-t">row {n(job.stop.row)}</span>
        <span>Stopped. {n(c.notRun)} rows not run.</span>
      </li>,
    );
  return (
    <div className="ap-ink jv-ink">
      <div className="ap-ink-head">
        <span>Run log</span>
        <span className="num">{Math.floor(c.p * 100)}%</span>
      </div>
      <div className="ap-ink-body">
        <div className="jv-clock">
          <span className="jv-clock-k">Accepted</span>
          <span className="jv-clock-v num">
            {n(c.accepted)}
            <span className="jv-clock-of"> of {n(job.rows)}</span>
          </span>
        </div>
        <div className="jv-ink-bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${c.p})` }} />
        </div>
        <ol className="jv-log" aria-label="Run log">
          {lines}
        </ol>
        <p className="jv-ink-foot">Leases last 90 s, renewed every 30 s.</p>
      </div>
    </div>
  );
}

/** What a booking now fixed at funding: provider, rates, the quoted max and the bond (section 5). */
function Booking({ job }: { job: Job }) {
  const o = job.offers[0];
  if (!o) return null;
  return (
    <div className="ap-two">
      <Kv
        rows={[
          { k: <K icon="server">Provider</K>, v: <Prov name={o.provider} /> },
          { k: <K icon="globe">Region</K>, v: o.region },
          {
            k: <K icon="coins">Per 1M</K>,
            v: (
              <span className="num">
                {formatMicro(String(o.rateIn))} in · {formatMicro(String(o.rateOut))} out
              </span>
            ),
          },
        ]}
      />
      <Kv
        rows={[
          { k: <K icon="lock">Quoted max</K>, v: <Usdg micro={o.maxBill} /> },
          { k: <K icon="shield">Bond</K>, v: job.bond ? <Usdg micro={job.bond} /> : <span className="dim">Not recorded</span> },
          { k: <K icon="clock">Projected</K>, v: `Finish by T + ${minutesLabel(o.deliveryMin)}` },
        ]}
      />
    </div>
  );
}

const VERDICT: Record<OfferRec["verdict"], string> = {
  eligible: "Eligible",
  "over-budget": "Over budget",
  "too-late": "Too late",
  region: "Outside regions",
};

function BidTable({ job }: { job: Job }) {
  const ranked = rankOffers(job.offers);
  const order = [...job.offers].sort((a, b) => {
    const ra = ranked.indexOf(a);
    const rb = ranked.indexOf(b);
    if (ra !== -1 && rb !== -1) return ra - rb;
    if (ra !== -1) return -1;
    if (rb !== -1) return 1;
    return a.seq - b.seq;
  });
  return (
    <div className="ap-table-wrap">
      <table className="ap-table is-stack jv-bids">
        <thead>
          <tr>
            <th scope="col">Provider</th>
            <th scope="col">Region</th>
            <th scope="col" className="r">
              Max bill
            </th>
            <th scope="col">Ready by</th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        <tbody>
          {order.map((o) => {
            const won = o.id === job.winner;
            const next = !won && ranked[1] === o;
            return (
              <tr key={o.id} className={won ? "is-win" : undefined}>
                <td className="ap-td-main">
                  <span className="ap-cell-main">
                    <Prov name={o.provider} className="jv-prov" />
                    <span>
                      Bid {o.seq} · {tPlus(o.arrivesAtSec)}
                    </span>
                  </span>
                </td>
                <td data-k="Region">{o.region}</td>
                <td className="r" data-k="Max bill">
                  <Usdg micro={o.maxBill} />
                </td>
                <td data-k="Ready by">T + {minutesLabel(o.deliveryMin)}</td>
                <td data-k="Result">
                  {won ? (
                    <span className="ap-good jv-won">Won</span>
                  ) : next && job.allowReplace ? (
                    "Next in line"
                  ) : (
                    <span className={o.verdict === "eligible" ? undefined : "dim"}>{VERDICT[o.verdict]}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

type Ev = { key: string; at: string; title: string; body: ReactNode; tx?: string; state: "done" | "now" | "next" };

function History({ job, now, ledger }: { job: Job; now: number; ledger: Entry[] }) {
  const t = now - job.createdAt;
  const m = money(job);
  const c = counts(job, now);
  const closed = job.phase !== "auction" || t >= AUCTION_MS;
  const refund = ledger.find((e) => e.kind === "refund");
  // Match the two section 8 refunds on their stage; older saved jobs only have the note text.
  const awardBack = ledger.find(
    (e) => e.kind === "refund" && (e.stage === "award" || (!e.stage && e.note.startsWith("Released at award"))),
  );
  const settleBack = ledger.find(
    (e) => e.kind === "refund" && (e.stage === "settle" || (!e.stage && e.note.startsWith("Released at settlement"))),
  );
  const settled = ledger.find((e) => e.kind === "settled");
  const delivered = job.phase === "delivered" || job.phase === "final";
  const evs: Ev[] = [
    {
      key: "fund",
      at: when(job.createdAt, now),
      title: "Funded",
      body: (
        <>
          <Usdg micro={job.budget} /> locked in escrow.
        </>
      ),
      tx: job.fundTx,
      state: "done",
    },
  ];

  if (job.phase === "cancelled" && !job.stop) {
    evs.push({
      key: "cancel",
      at: when(refund?.at ?? now, now),
      title: "Cancelled",
      body: (
        <>
          <Usdg micro={job.budget} /> refunded.
        </>
      ),
      tx: refund?.tx,
      state: "done",
    });
    return <HistoryList evs={evs} />;
  }

  if (job.mode === "now" && m.winner) {
    // One transaction funds the hold, names the provider and locks its bond (section 9).
    evs.push({
      key: "book",
      at: when(job.createdAt, now),
      title: "Booked",
      body: (
        <>
          {m.winner.provider}, quoted max <Usdg micro={m.winner.maxBill} />.{job.bond && <> Bond <Usdg micro={job.bond} /> locked.</>}
        </>
      ),
      tx: job.fundTx,
      state: "done",
    });
  }

  const bidsIn = job.offers.filter((o) => (o.arrivesAtSec * 1000) / SPEED <= t).length;
  const eligible = job.offers.filter((o) => o.verdict === "eligible").length;
  if (job.mode !== "now") evs.push({
    key: "close",
    at: closed ? when(job.createdAt + AUCTION_MS, now) : "Until T + 02:00",
    title: closed ? "Bids opened" : "Bidding",
    body: closed
      ? `${job.offers.length} bids, ${eligible} eligible.`
      : `${bidsIn} sealed ${bidsIn === 1 ? "bid" : "bids"} so far.`,
    state: closed ? "done" : "now",
  });

  if (!m.winner) {
    const gone = job.phase === "no-award";
    evs.push({
      key: "noaward",
      at: gone ? when(job.createdAt + NO_AWARD_MS, now) : "T + 05:00",
      title: gone ? "No award" : "Waiting for a bid",
      body: gone ? (
        <>
          <Usdg micro={job.budget} /> refunded.
        </>
      ) : (
        "Full refund if none fits."
      ),
      tx: gone ? refund?.tx : undefined,
      state: gone ? "done" : closed ? "now" : "next",
    });
    return <HistoryList evs={evs} />;
  }

  if (job.mode !== "now") evs.push({
    key: "award",
    at: closed ? when(job.createdAt + AUCTION_MS, now) : "T + 02:00",
    title: "Awarded",
    body: closed ? (
      <>
        {m.winner.provider}, ceiling <Usdg micro={m.winner.maxBill} />.
        {awardBack && (
          <>
            {" "}
            <Usdg micro={awardBack.amount} /> back.
          </>
        )}
      </>
    ) : (
      "Lowest eligible max bill wins."
    ),
    tx: awardBack?.tx,
    state: closed ? "done" : "next",
  });

  const running = job.phase === "running" && !job.stop;
  const ran = running || delivered || !!job.stop;
  evs.push({
    key: "run",
    at: ran ? when(startAt(job), now) : "After award",
    title: "Running",
    body: running
      ? `${n(c.accepted)} of ${n(job.rows)} rows.`
      : ran
        ? `${n(c.okTotal)} accepted, ${c.failedTotal} failed.`
        : `${LEASE_ROWS} rows per lease.`,
    state: running ? "now" : ran ? "done" : "next",
  });

  if (job.replacement && c.row >= job.replacement.atRow) {
    evs.push({
      key: "swap",
      at: `Row ${n(job.replacement.atRow)}`,
      title: "Provider replaced",
      body: `${job.replacement.from} to ${job.replacement.to}, same rates or lower.`,
      state: "done",
    });
  }

  if (job.stop) {
    evs.push({
      key: "stop",
      at: when(job.stop.at, now),
      title: "Stopped",
      body: `${job.stop.row ? `At row ${n(job.stop.row)}` : "Before the first row"}. ${n(c.notRun)} rows not run.`,
      tx: job.stop.tx,
      state: "done",
    });
    if (job.phase === "cancelled") {
      evs.push({
        key: "refund",
        at: when(job.stop.at, now),
        title: "Refunded",
        body: (
          <>
            <Usdg micro={settleBack?.amount ?? job.refund} /> back. Nothing charged.
          </>
        ),
        tx: settleBack?.tx,
        state: "done",
      });
      return <HistoryList evs={evs} />;
    }
  }

  evs.push({
    key: "deliver",
    at: delivered ? when(deliveredAt(job), now) : `By ${when(deadlineAt(job), now)}`,
    title: "Delivered",
    body: delivered ? (
      <>
        <Usdg micro={settleBack?.amount ?? job.refund} /> unused back.
      </>
    ) : (
      "Results and unused budget arrive."
    ),
    tx: delivered ? (settleBack ?? refund)?.tx : undefined,
    state: delivered ? "done" : job.stop ? "now" : "next",
  });

  evs.push({
    key: "window",
    at: job.challenge
      ? when(job.challenge.at, now)
      : job.phase === "final"
        ? when(settled?.at ?? challengeEndsAt(job), now)
        : delivered
          ? `Until ${when(challengeEndsAt(job), now)}`
          : "24 hours",
    title: job.challenge ? "Challenged" : "Challenge window",
    body: job.challenge
      ? `${job.challenge.reason}.`
      : job.phase === "final"
        ? `No challenge${job.closedEarly ? ", closed early (demo)" : ""}.`
        : "24 hours to check results.",
    state: job.phase === "delivered" && !job.challenge ? "now" : job.phase === "delivered" || job.phase === "final" ? "done" : "next",
  });

  if (job.challenge) {
    const r = job.ruling;
    evs.push({
      key: "ruling",
      at: r ? when(r.at, now) : `By ${when(rulingDueAt(job), now)}`,
      title: r ? (r.kind === "timeout" ? "No ruling" : "Ruling") : "Review",
      body: r ? r.reason : "2 of 3 reviewers. No ruling in 72 h: charge back.",
      tx: r?.tx,
      state: r ? "done" : "now",
    });
    if (r?.kind === "timeout") {
      evs.push({
        key: "refunded",
        at: when(r.at, now),
        title: "Refunded",
        body: (
          <>
            <Usdg micro={r.before.charge} /> back. Bonds released, no penalty.
          </>
        ),
        tx: r.tx,
        state: "done",
      });
      return <HistoryList evs={evs} />;
    }
  }

  evs.push({
    key: "settle",
    at: settled ? when(settled.at, now) : "After the window",
    title: "Settled",
    body:
      job.phase === "final" ? (
        <>
          <Usdg micro={job.credit} /> provider, <Usdg micro={job.fee} /> fee.
        </>
      ) : (
        "Provider and fee paid from escrow."
      ),
    tx: settled?.tx,
    state: job.phase === "final" ? "done" : "next",
  });

  return <HistoryList evs={evs} />;
}

function HistoryList({ evs }: { evs: Ev[] }) {
  return (
    <ol className="jv-hist">
      {evs.map((e) => (
        <li key={e.key} className={`is-${e.state}`}>
          <span className="jv-hist-at">{e.at}</span>
          <div className="jv-hist-what">
            <p className="jv-hist-title">
              {e.title}
              <span className="sr-only">
                {e.state === "done" ? ", done" : e.state === "now" ? ", in progress" : ", not yet"}
              </span>
            </p>
            <p className="jv-hist-body">{e.body}</p>
          </div>
          <div className="jv-hist-tx">
            {e.tx ? (
              <span className="jv-k" title="Transaction">
                <Icon name="chain" size={14} />
                <CopyText value={e.tx} display={short(e.tx, 6, 4)} label={`${e.title} transaction`} />
              </span>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ==========================================================================
   Results
   ========================================================================== */

type Files = ReturnType<typeof makeFiles>;

// Stable error codes for failed rows (whitepaper §3). Every one can run again as a new job.
const ERROR_CODES: Record<string, string> = {
  "Generation stopped before any text was returned.": "empty_output",
  "Row timed out on the provider after 3 attempts.": "provider_timeout",
};
export const errorCode = (reason: string) => ERROR_CODES[reason] ?? "row_failed";

/** Splits the receipt's token totals over the rows, so per-row usage adds up to what was billed. */
function rowUsage(job: Job, ids: string[], inTok: number, outTok: number) {
  const weights = ids.map((id) => {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return 0.75 + (h % 1000) / 2000; // within 25% of the average, so no row passes its max_tokens
  });
  const total = weights.reduce((a, w) => a + w, 0) || 1;
  const out = new Map<string, { prompt: number; completion: number }>();
  let pIn = 0;
  let pOut = 0;
  ids.forEach((id, i) => {
    const last = i === ids.length - 1;
    const prompt = last ? inTok - pIn : Math.floor((inTok * weights[i]) / total);
    const completion = last ? outTok - pOut : Math.floor((outTok * weights[i]) / total);
    pIn += prompt;
    pOut += completion;
    out.set(id, { prompt, completion });
  });
  return out;
}

function makeFiles(job: Job, ledger: Entry[]) {
  const failed = new Set(job.failedIds.map((f) => f.id));
  const ran = job.stop ? job.ids.slice(0, job.stop.row) : job.ids;
  const okIds = ran.filter((i) => !failed.has(i));
  const notRunIds = job.stop ? job.ids.slice(job.stop.row) : [];
  const inTok = job.parts.reduce((a, p) => a + p.inputTokens, 0);
  const outTok = job.parts.reduce((a, p) => a + p.outputTokens, 0);
  const m = money(job);
  const settled = ledger.find((e) => e.kind === "settled");
  const timedOut = job.ruling?.kind === "timeout";
  // Section 19: outputs are removed 30 days after the job closes.
  const closedAt = job.phase === "final" ? (job.ruling?.at ?? settled?.at ?? challengeEndsAt(job)) : null;
  const keptUntil = closedAt === null ? null : closedAt + KEEP_FILES_MS;
  const outcome = job.stop ? "stopped" : job.failedIds.length ? "partial" : "complete";

  const resultsText = () => {
    const usage = rowUsage(job, okIds, inTok, outTok);
    return okIds
      .map((cid) => {
        const u = usage.get(cid)!;
        return JSON.stringify({
          custom_id: cid,
          response: {
            status_code: 200,
            body: {
              model: job.model,
              choices: [{ index: 0, message: { role: "assistant", content: sampleOutput(cid) }, finish_reason: "stop" }],
              usage: { prompt_tokens: u.prompt, completion_tokens: u.completion, total_tokens: u.prompt + u.completion },
            },
          },
          error: null,
        });
      })
      .join("\n");
  };

  const errorsText = () =>
    [
      ...job.failedIds.map((f) =>
        JSON.stringify({ custom_id: f.id, response: null, error: { code: errorCode(f.reason), message: f.reason, retryable: true } }),
      ),
      ...notRunIds.map((id) =>
        JSON.stringify({
          custom_id: id,
          response: null,
          error: { code: "not_run_stopped", message: "Not run. The job was stopped before this row.", retryable: true },
        }),
      ),
    ].join("\n");

  const manifest = async () => {
    const results = resultsText();
    const errors = errorsText();
    const [rd, ed] = await Promise.all([sha256(results), sha256(errors)]);
    const expires = keptUntil === null ? "30 days after the job closes" : new Date(keptUntil).toISOString();
    return {
      batch_id: job.id,
      chain_id: CHAIN_ID,
      model: job.model,
      model_revision: getModel(job.model)?.revision ?? null,
      input: { name: job.fileName, sha256: job.digest, rows: job.rows },
      files: [
        { name: `${job.id}-results.jsonl`, sha256: rd, rows: okIds.length, expires_at: expires },
        { name: `${job.id}-errors.jsonl`, sha256: ed, rows: job.failedIds.length + notRunIds.length, expires_at: expires },
      ],
      outcome,
      delivered_at: new Date(deliveredAt(job)).toISOString(),
      note: "Prototype manifest. One record per row ID across the two files, in file order.",
    };
  };

  const receipt = () => ({
    job_id: job.id,
    chain_id: CHAIN_ID,
    booking: job.mode ?? "auction",
    model: job.model,
    file_sha256: job.digest,
    window_hours: job.windowH,
    rows_succeeded: okIds.length,
    rows_failed: job.failedIds.length,
    ...(job.stop ? { rows_not_run: notRunIds.length, stopped_at: new Date(job.stop.at).toISOString() } : {}),
    input_tokens: inTok,
    output_tokens: outTok,
    parts: job.parts.map((p) => ({
      provider: p.provider,
      rows: p.rows,
      input_tokens: p.inputTokens,
      output_tokens: p.outputTokens,
      rate_in_per_1m: plain(String(p.rateIn)),
      rate_out_per_1m: plain(String(p.rateOut)),
      provider_credit: plain(p.credit),
    })),
    protocol_fee: plain(job.fee),
    charge: plain(job.charge),
    delivered_at: new Date(deliveredAt(job)).toISOString(),
    challenge_window_ends: new Date(challengeEndsAt(job)).toISOString(),
    provider_signature: `0x${job.id.replace("job_", "")}${"0".repeat(8)}…`,
    note: "Prototype receipt. The signature is a placeholder.",
  });

  const invoice = () => ({
    batch_id: job.id,
    chain_id: CHAIN_ID,
    escrow_state: timedOut ? "refunded" : job.phase === "final" ? "settled" : job.challenge ? "disputed" : "proposed",
    booking: job.mode ?? "auction",
    outcome,
    accepted_rows: okIds.length,
    failed_rows: job.failedIds.length,
    ...(job.stop ? { rows_not_run: notRunIds.length, stop_tx: job.stop.tx } : {}),
    initial_hold_micro: job.budget,
    awarded_cap_micro: m.ceiling?.toString() ?? null,
    returned_above_cap_micro: m.split ? m.above!.toString() : null,
    provider_credits: job.parts.map((p) => ({
      provider: p.provider,
      rows: p.rows,
      input_tokens: p.inputTokens,
      output_tokens: p.outputTokens,
      rate_in_micro_per_1m: String(p.rateIn),
      rate_out_micro_per_1m: String(p.rateOut),
      amount_micro: p.credit,
    })),
    fee_bps: 500,
    fee_micro: job.fee,
    charge_micro: job.charge,
    returned_under_cap_micro: m.split ? m.under!.toString() : null,
    returned_micro: job.refund,
    funding_tx: job.fundTx,
    settlement_tx: settled?.tx ?? null,
    provider_bond_micro: job.bond ?? null,
    ruling: job.ruling
      ? { kind: job.ruling.kind, reason: job.ruling.reason, proposed_charge_micro: job.ruling.before.charge, tx: job.ruling.tx }
      : null,
    note: "Prototype invoice. Amounts follow the whitepaper, section 8.",
  });

  return {
    okIds,
    notRunIds,
    keptUntil,
    receipt,
    results: () => downloadText(`${job.id}-results.jsonl`, resultsText()),
    errors: () => downloadText(`${job.id}-errors.jsonl`, errorsText()),
    manifestFile: async () =>
      downloadText(`${job.id}-manifest.json`, JSON.stringify(await manifest(), null, 2), "application/json"),
    receiptFile: () => downloadText(`${job.id}-receipt.json`, JSON.stringify(receipt(), null, 2), "application/json"),
    invoiceJson: () => downloadText(`${job.id}-invoice.json`, JSON.stringify(invoice(), null, 2), "application/json"),
    invoiceCsv: () => {
      const rows: (string | number)[][] = [
        ["item", "provider", "rows", "input_tokens", "output_tokens", "calculation", "amount_usdg"],
        ["Hold at funding", "", "", "", "", "", plain(job.budget)],
      ];
      if (m.ceiling !== null) rows.push(["Winning ceiling", m.winner?.provider ?? "", "", "", "", "max bill of the winning bid", plain(m.ceiling)]);
      if (m.split) rows.push(["Returned, above the ceiling", "", "", "", "", "hold - ceiling", plain(m.above!)]);
      for (const p of job.parts)
        rows.push([
          "Provider credit",
          p.provider,
          p.rows,
          p.inputTokens,
          p.outputTokens,
          `(${p.inputTokens} x ${plain(String(p.rateIn))} + ${p.outputTokens} x ${plain(String(p.rateOut))}) / 1M`,
          plain(p.credit),
        ]);
      rows.push(["Protocol fee", "", "", "", "", "credit x 5%", plain(job.fee)]);
      rows.push(["Charge", "", "", "", "", "credit + fee", plain(job.charge)]);
      if (m.split) rows.push(["Returned, unused under the ceiling", "", "", "", "", "ceiling - charge", plain(m.under!)]);
      rows.push(["Total returned", "", "", "", "", "hold - charge", plain(job.refund)]);
      downloadText(`${job.id}-invoice.csv`, rows.map((r) => r.join(",")).join("\n"), "text/csv");
    },
  };
}

/** Icon-only button: the label goes to aria-label and the tooltip. */
function IconBtn({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button type="button" className="lp-btn lp-btn-sm ap-icon-btn" onClick={onClick} aria-label={label} title={label}>
      <Icon name={icon} />
    </button>
  );
}

function Results({
  job,
  now,
  files,
  onChallenge,
  onReceipt,
  onRetry,
  retrying,
}: {
  job: Job;
  now: number;
  files: Files;
  onChallenge: () => void;
  onReceipt: () => void;
  onRetry: () => void;
  retrying: boolean;
}) {
  const [shown, setShown] = useState(12);
  const [allFails, setAllFails] = useState(false);
  const left = Math.max(0, challengeEndsAt(job) - now);
  const failedById = new Map(job.failedIds.map((f) => [f.id, f.reason]));
  const failCount = job.failedIds.length;
  const notRun = files.notRunIds.length;
  const errCount = failCount + notRun;
  const outIds = job.stop ? job.ids.slice(0, job.stop.row) : job.ids;
  const m = money(job);

  const fileRows: { name: string; icon: IconName; what: ReactNode; act: ReactNode }[] = [
    {
      name: "results.jsonl",
      icon: "file",
      what: <>{n(files.okIds.length)} rows, in order</>,
      act: <IconBtn icon="download" label="Download results" onClick={files.results} />,
    },
    {
      name: "errors.jsonl",
      icon: "warning",
      what: errCount
        ? [failCount ? `${n(failCount)} failed` : "", notRun ? `${n(notRun)} not run` : ""].filter(Boolean).join(", ")
        : "Empty",
      act: errCount ? <IconBtn icon="download" label="Download errors" onClick={files.errors} /> : null,
    },
    {
      name: "manifest.json",
      icon: "shield",
      what: "Digests, row counts, expiry",
      act: <IconBtn icon="download" label="Download manifest" onClick={() => void files.manifestFile()} />,
    },
    {
      name: "receipt.json",
      icon: "receipt",
      what: "Signed token counts",
      act: (
        <span className="rs-file-acts">
          <IconBtn icon="eye" label="View receipt" onClick={onReceipt} />
          <IconBtn icon="download" label="Download receipt" onClick={files.receiptFile} />
        </span>
      ),
    },
    {
      name: "invoice.csv",
      icon: "receipt",
      what: "For your books",
      act: <IconBtn icon="download" label="Download invoice as CSV" onClick={files.invoiceCsv} />,
    },
    {
      name: "invoice.json",
      icon: "receipt",
      what: "API format",
      act: <IconBtn icon="download" label="Download invoice as JSON" onClick={files.invoiceJson} />,
    },
  ];

  type Line = { k: string; calc: ReactNode; v: string | bigint; strong?: boolean };
  const above = m.split && m.above! > ZERO;
  const lines: Line[] = [{ k: "Hold", calc: job.mode === "now" ? "Quoted max, at funding" : "At funding", v: job.budget }];
  if (m.ceiling !== null && job.mode !== "now")
    lines.push({ k: "Ceiling", calc: `${m.winner?.provider} max bill, fee included`, v: m.ceiling });
  if (above) lines.push({ k: "Above ceiling", calc: `${formatMicro(job.budget)} − ${formatMicro(m.ceiling!)}`, v: m.above! });
  for (const p of job.parts)
    lines.push({
      k: `Credit, ${p.provider}`,
      calc: `${n(p.inputTokens)} in × ${formatMicro(String(p.rateIn))} + ${n(p.outputTokens)} out × ${formatMicro(String(p.rateOut))}, per 1M`,
      v: p.credit,
    });
  lines.push({ k: "Fee", calc: `${formatMicro(job.credit)} × 5%`, v: job.fee });
  lines.push({ k: "Charge", calc: `${formatMicro(job.credit)} + ${formatMicro(job.fee)}`, v: job.charge, strong: true });
  if (above) lines.push({ k: "Under ceiling", calc: `${formatMicro(m.ceiling!)} − ${formatMicro(job.charge)}`, v: m.under! });
  lines.push({
    k: "Returned",
    calc: above ? `${formatMicro(m.above!)} + ${formatMicro(m.under!)}` : `${formatMicro(job.budget)} − ${formatMicro(job.charge)}`,
    v: job.refund,
    strong: true,
  });
  // Section 9: no ruling in 72 h refunds the held charge, so the bill shows what was proposed and the zero charge.
  if (job.ruling?.kind === "timeout") {
    lines.splice(1, lines.length - 1,
      { k: "Proposed charge", calc: "Held for review", v: job.ruling.before.charge },
      { k: "Charge", calc: "No ruling in 72 h", v: "0", strong: true },
      { k: "Returned", calc: "The whole hold", v: job.refund, strong: true },
    );
  }

  return (
    <>
      <Section
        id="rs-files"
        title="Files"
        aside={<span>{files.keptUntil === null ? "Kept 30 days after close" : `Kept until ${new Date(files.keptUntil).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`}</span>}
      >
        <div className="ap-table-wrap">
          <table className="ap-table is-stack rs-files">
            <thead>
              <tr>
                <th scope="col">File</th>
                <th scope="col">Contents</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {fileRows.map((f) => (
                <tr key={f.name}>
                  <td className="ap-td-main">
                    <span className="jv-k">
                      <Icon name={f.icon} size={14} />
                      <span className="ap-id rs-file">
                        {job.id}-{f.name}
                      </span>
                    </span>
                  </td>
                  <td data-k="Contents">{f.what}</td>
                  <td className="r ap-td-act">{f.act}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="rs-inv" title="Invoice" aside={<span>USDG</span>}>
        <div className="ap-table-wrap">
          <table className="ap-table is-stack rs-inv">
            <thead>
              <tr>
                <th scope="col">Entry</th>
                <th scope="col">Calculation</th>
                <th scope="col" className="r">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={`${l.k}-${i}`} className={l.strong ? "is-strong" : undefined}>
                  <td className="ap-td-main">{l.k}</td>
                  <td data-k="Calculation" className="rs-calc">
                    {l.calc}
                  </td>
                  <td className="r" data-k="Amount">
                    <Usdg micro={l.v} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {job.ruling?.kind === "corrected" && (
          <Note icon="gavel">
            Corrected by review: {formatMicro(job.ruling.before.charge)} proposed, {formatMicro(job.charge)} final.
          </Note>
        )}
      </Section>

      <Section
        id="rs-ch"
        title="Challenge window."
        dim={
          job.phase === "final"
            ? job.ruling
              ? "Reviewed."
              : "Closed."
            : job.challenge
              ? `Ruling by ${when(rulingDueAt(job), now)}.`
              : `${duration(left)} left.`
        }
      >
        {job.phase === "final" && job.ruling && job.challenge ? (
          <div className="ap-stack">
            <div className="ap-metas">
              <span className={`chip ${job.ruling.kind === "kept" ? "chip-neutral" : "chip-success"}`}>
                <span className="dot" aria-hidden="true" />
                {job.ruling.kind === "timeout" ? "Refunded" : job.ruling.kind === "corrected" ? "Corrected" : "Bill stands"}
              </span>
              <span className="jv-k" title="Ruling transaction">
                <Icon name="chain" size={14} />
                <CopyText value={job.ruling.tx} display={short(job.ruling.tx, 6, 4)} label="ruling transaction" />
              </span>
            </div>
            <p className="ap-p">
              <strong>{job.challenge.reason}.</strong> {job.ruling.reason}
            </p>
          </div>
        ) : job.phase === "final" ? (
          <p className="ap-p">No challenge{job.closedEarly ? ", closed early (demo)" : ""}.</p>
        ) : job.challenge ? (
          <div className="ap-stack">
            <div className="ap-alert is-warn">
              <span className="chip chip-warning">
                <span className="dot" aria-hidden="true" />
                Under review
              </span>
              <p>
                <strong>{job.challenge.reason}</strong>
                {job.challenge.rows ? (
                  <>
                    , <span className="ap-id">{job.challenge.rows}</span>
                  </>
                ) : (
                  ", whole job"
                )}
                . 2 of 3 reviewers decide.
              </p>
            </div>
            <div className="ap-actions">
              <button type="button" className="lp-btn rs-demo" onClick={() => ruleChallenge(job.id)}>
                <Icon name="gavel" />
                Rule now (demo)
              </button>
              <button type="button" className="lp-btn rs-demo" onClick={() => skipToTimeout(job.id)}>
                <Icon name="clock" />
                Skip 72 h (demo)
              </button>
            </div>
          </div>
        ) : (
          <div className="ap-stack">
            <div className="ap-metas">
              <Meta icon="calendar" label="Ends">
                Ends {when(challengeEndsAt(job), now)}
              </Meta>
              <Meta icon="lock" label="Held">
                <Usdg micro={job.charge} /> held
              </Meta>
            </div>
            <div className="ap-actions">
              <button type="button" className="lp-btn" onClick={onChallenge}>
                <Icon name="flag" />
                Challenge
              </button>
              <button type="button" className="lp-btn rs-demo" onClick={() => endChallengeWindow(job.id)}>
                End window (demo)
              </button>
            </div>
          </div>
        )}
      </Section>

      {failCount > 0 && (
        <Section id="rs-fail" title="Failed rows." dim="Not billed.">
          <div className="ap-table-wrap">
            <table className="ap-table is-stack rs-fails">
              <thead>
                <tr>
                  <th scope="col">Row</th>
                  <th scope="col">Code</th>
                  <th scope="col">Reason</th>
                </tr>
              </thead>
              <tbody>
                {(allFails ? job.failedIds : job.failedIds.slice(0, 6)).map((f) => (
                  <tr key={f.id}>
                    <td className="ap-td-main">
                      <span className="ap-id">{f.id}</span>
                    </td>
                    <td data-k="Code">
                      <span className="ap-id">{errorCode(f.reason)}</span>
                    </td>
                    <td data-k="Reason">{f.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="ap-actions rs-retry">
            <button type="button" className="lp-btn" onClick={onRetry} disabled={retrying}>
              <Icon name="retry" />
              {retrying ? "Preparing" : `Retry ${failCount} as a new job`}
            </button>
            {failCount > 6 && (
              <button type="button" className="lp-btn lp-btn-sm" onClick={() => setAllFails((v) => !v)} aria-expanded={allFails}>
                <Icon name={allFails ? "chevronDown" : "chevronRight"} />
                {allFails ? "Show fewer" : `Show all ${failCount}`}
              </button>
            )}
          </div>
        </Section>
      )}

      <Section id="rs-out" title="Outputs" aside={<span>Examples</span>}>
        <ol className="rs-rows">
          {outIds.slice(0, shown).map((cid, i) => {
            const reason = failedById.get(cid);
            return (
              <li key={cid} className={reason ? "is-failed" : undefined}>
                <span className="rs-row-n num">{i + 1}</span>
                <div className="rs-row-body">
                  <span className="rs-row-id">
                    <span className="ap-id">{cid}</span>
                    {reason && (
                      <span className="chip chip-danger">
                        <span className="dot" aria-hidden="true" />
                        Failed
                      </span>
                    )}
                  </span>
                  <span className="rs-row-text">{reason ?? sampleOutput(cid)}</span>
                </div>
              </li>
            );
          })}
        </ol>
        {shown < outIds.length && (
          <div className="ap-actions rs-more">
            <button type="button" className="lp-btn lp-btn-sm" onClick={() => setShown((k) => k + 24)}>
              <Icon name="chevronDown" />
              Show 24 more
            </button>
            <span className="ap-note num">
              {n(shown)} / {n(outIds.length)}
            </span>
          </div>
        )}
      </Section>
    </>
  );
}

/* ---------- Challenge form ---------- */

// The claim types from whitepaper §10. A valid answer the buyer disagrees with is outside the payment test.
const REASONS = ["Missing files", "Wrong counts", "Duplicate billing", "Wrong model revision", "Missed service", "Other written term"];

function ChallengeForm({ onCancel, onSubmit }: { onCancel: () => void; onSubmit: (reason: string, rows: string) => void }) {
  const [reason, setReason] = useState("");
  const [rows, setRows] = useState("");
  const [err, setErr] = useState(false);
  const formId = useId();
  return (
    <form
      className="ap-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!reason) return setErr(true);
        onSubmit(reason, rows.trim());
      }}
    >
      <fieldset className="ap-fieldset">
        <legend>What is wrong?</legend>
        <div>
          {REASONS.map((r) => (
            <label key={r} className="ap-check">
              <input type="radio" name={`reason-${formId}`} checked={reason === r} onChange={() => setReason(r)} />
              {r}
            </label>
          ))}
        </div>
        {err && !reason && (
          <p className="field-error" role="alert">
            Pick a reason.
          </p>
        )}
        <span className="help">Disagreeing with a valid answer is not a reason.</span>
      </fieldset>
      <div className="field">
        <label htmlFor={`rows-${formId}`}>Row IDs, optional</label>
        <input
          id={`rows-${formId}`}
          className="input"
          value={rows}
          placeholder="ticket-00012, ticket-00090"
          onChange={(e) => setRows(e.target.value)}
        />
        <span className="help">Empty means the whole job.</span>
      </div>
      <Note icon="gavel">2 of 3 reviewers decide. The charge stays held.</Note>
      <div className="ap-actions is-end">
        <button type="button" className="lp-btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="lp-btn lp-btn-primary">
          <Icon name="flag" />
          Submit challenge
        </button>
      </div>
    </form>
  );
}
