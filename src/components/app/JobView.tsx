"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { downloadText, parseBatch, retryBatch, sampleOutput } from "@/lib/jsonl";
import { getModel } from "@/lib/models";
import {
  AUCTION_MS,
  CHAIN_ID,
  CHALLENGE_MS,
  LEASE_ROWS,
  NO_AWARD_MS,
  RUN_MS,
  SPEED,
  cancelJob,
  endChallengeWindow,
  estimateFor,
  fileChallenge,
  formatMicro,

  jobStatus,
  minutesLabel,
  protoClock,
  rankOffers,
  short,
  updateDraft,
  useAppState,
  type Job,
} from "@/lib/store";
import { CopyText, Dialog, Empty, Loading, PageHead, Usdg, useNow } from "./ui";

function statusChip(j: Job, now: number) {
  const label = jobStatus(j, now);
  const tone =
    j.phase === "auction" || j.phase === "running"
      ? "chip-pink"
      : j.phase === "delivered"
        ? j.challenge
          ? "chip-warning"
          : "chip-success"
        : j.phase === "final"
          ? "chip-success"
          : "chip-neutral";
  return (
    <span className={`chip ${tone}`}>
      <span className="dot" aria-hidden="true" />
      {label}
    </span>
  );
}

export function JobView({ id }: { id: string }) {
  const s = useAppState();
  const now = useNow(250);
  const [tab, setTab] = useState<"track" | "results" | null>(null);

  if (!s.hydrated || !now) return <Loading what="job" />;
  const job = s.jobs.find((j) => j.id === id);
  if (!job) {
    return (
      <div className="card">
        <Empty
          title="Job not found in this browser"
          action={
            <Link href="/app/jobs" className="btn btn-primary">
              See your jobs
            </Link>
          }
        >
          The prototype keeps jobs in this browser only. <span className="mono">{id}</span> was made somewhere else or the
          demo was reset.
        </Empty>
      </div>
    );
  }

  const hasResults = job.phase === "delivered" || job.phase === "final";
  const active = tab ?? (hasResults ? "results" : "track");

  return (
    <div className="ap-page">
      <PageHead
        label="Job"
        title={getModel(job.model)?.name ?? job.model}
        actions={
          <div className="jv-head-actions">
            {statusChip(job, now)}
            {job.phase === "auction" && now - job.createdAt < AUCTION_MS && (
              <button type="button" className="btn btn-secondary" onClick={() => cancelJob(job.id)}>
                Cancel for a full refund
              </button>
            )}
          </div>
        }
      >
        <span className="jv-sub">
          <CopyText value={job.id} label="job ID" /> {job.rows.toLocaleString("en-US")} rows · {job.windowH}h window · budget{" "}
          <Usdg micro={job.budget} />
        </span>
      </PageHead>

      <div className="seg jv-tabs" role="tablist" aria-label="Job views">
        <button type="button" role="tab" aria-selected={active === "track"} aria-controls="jv-panel" onClick={() => setTab("track")}>
          Track
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={active === "results"}
          aria-controls="jv-panel"
          disabled={!hasResults}
          title={hasResults ? undefined : "Results appear after delivery"}
          onClick={() => setTab("results")}
        >
          Results
        </button>
      </div>

      <div id="jv-panel" role="tabpanel">
        {active === "track" ? <Track job={job} now={now} /> : <Results job={job} now={now} />}
      </div>
    </div>
  );
}

// ---------------- Track ----------------

function Track({ job, now }: { job: Job; now: number }) {
  const t = now - job.createdAt;
  const winner = job.offers.find((o) => o.id === job.winner);
  const bidsIn = job.offers.filter((o) => (o.arrivesAtSec * 1000) / SPEED <= t);
  const closed = t >= AUCTION_MS || job.phase !== "auction";
  const runT = Math.min(Math.max(t - AUCTION_MS, 0), RUN_MS);
  const progress = job.phase === "running" ? runT / RUN_MS : job.phase === "delivered" || job.phase === "final" ? 1 : 0;
  const okTotal = job.rows - job.failedIds.length;
  const done = Math.floor(okTotal * progress);
  const failedNow = Math.floor(job.failedIds.length * progress);
  const leases = Math.ceil(job.rows / LEASE_ROWS);
  const leaseNow = Math.min(leases, Math.floor(leases * progress) + (progress < 1 ? 1 : 0));
  const swapped = job.replacement && done >= job.replacement.atRow;
  const deliveredAt = job.createdAt + AUCTION_MS + RUN_MS;

  type Step = { title: string; body: React.ReactNode; state: "done" | "active" | "next" | "skip"; at?: string };
  const fmt = (ms: number) => new Date(ms).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const phaseIdx = { auction: 1, running: 3, delivered: 5, final: 7, "no-award": 2, cancelled: 1 }[job.phase];

  const steps: Step[] = [
    {
      title: "Funded",
      state: "done",
      at: fmt(job.createdAt),
      body: (
        <>
          Budget locked in escrow. Transaction <CopyText value={job.fundTx} display={short(job.fundTx, 10, 6)} label="funding transaction" />
        </>
      ),
    },
    {
      title: closed ? "Bidding closed" : "Bidding",
      state: job.phase === "cancelled" ? "skip" : closed ? "done" : "active",
      at: closed ? `T + 02:00` : `T + ${protoClock(t)}`,
      body: closed ? (
        `${job.offers.length} sealed bids received.`
      ) : (
        <>
          <span className="num">{bidsIn.length}</span> sealed {bidsIn.length === 1 ? "bid" : "bids"} so far. Bids stay
          private until the auction closes.
        </>
      ),
    },
    job.winner
      ? {
          title: "Awarded",
          state: phaseIdx >= 3 ? "done" : closed ? "active" : "next",
          body: winner && closed ? (
            <>
              {winner.provider} ({winner.region}) won with a max bill of <Usdg micro={winner.maxBill} /> and promised delivery by T
              + {minutesLabel(winner.deliveryMin)}.
            </>
          ) : (
            "When bidding closes, the lowest eligible max bill wins."
          ),
        }
      : {
          title: job.phase === "no-award" ? "No eligible bid, refunded" : "Waiting for an eligible bid",
          state: job.phase === "no-award" ? "done" : job.phase === "cancelled" ? "skip" : closed ? "active" : "next",
          at: job.phase === "no-award" ? "T + 05:00" : undefined,
          body:
            job.phase === "cancelled"
              ? "You cancelled before the award. The full budget is back in your wallet."
              : "No bid fits the budget, window and region. If none is awarded by T + 05:00, the whole budget comes back.",
        },
    {
      title: "Running",
      state: job.phase === "running" ? "active" : phaseIdx > 3 && job.winner ? "done" : "next",
      body: (
        <>
          <span className="num">{done.toLocaleString("en-US")}</span> of{" "}
          <span className="num">{job.rows.toLocaleString("en-US")}</span> rows done
          {failedNow > 0 && (
            <>
              , <span className="num jv-bad">{failedNow}</span> failed
            </>
          )}
          . Runners lease {LEASE_ROWS} rows at a time and renew each lease every 90 s.
        </>
      ),
    },
    {
      title: "Delivered",
      state: phaseIdx >= 5 ? "done" : "next",
      at: phaseIdx >= 5 ? fmt(deliveredAt) : undefined,
      body:
        phaseIdx >= 5 ? (
          <>
            Results are ready. <Usdg micro={job.refund} /> unused budget went back to your wallet.
          </>
        ) : (
          "Results and the unused budget arrive here."
        ),
    },
    {
      title: job.challenge ? "Challenged" : "Challenge window",
      state: job.phase === "final" ? "done" : job.phase === "delivered" ? "active" : "next",
      body: job.challenge
        ? "Two of three reviewers decide. The charge stays in escrow until then."
        : "24 hours to check the results. The charge stays in escrow meanwhile.",
    },
    {
      title: "Settled",
      state: job.phase === "final" ? "done" : "next",
      body: "The provider and the protocol fee are paid from escrow.",
    },
  ];

  const visible = steps.filter((st, i) => !(job.phase === "no-award" || job.phase === "cancelled") || i < 3);

  return (
    <div className="jv-grid">
      <ol className="jv-timeline card">
        {visible.map((st) => (
          <li key={st.title} className={`is-${st.state}`}>
            <span className="jv-mark" aria-hidden="true">
              {st.state === "done" ? (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              ) : null}
            </span>
            <div className="jv-step">
              <p className="jv-step-title">
                {st.title}
                {st.at && <span className="mono small muted">{st.at}</span>}
                <span className="sr-only">
                  {st.state === "done" ? ", done" : st.state === "active" ? ", in progress" : st.state === "skip" ? ", skipped" : ", not yet"}
                </span>
              </p>
              <p className="small muted">{st.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="jv-side">
        {job.phase === "auction" && !closed && (
          <section className="card jv-auction" aria-labelledby="jv-auc">
            <div className="card-head">
              <h2 id="jv-auc" className="nb-h">
                Auction
              </h2>
              <span className="small muted">Demo runs at {SPEED}x speed</span>
            </div>
            <div className="card-body ap-stack">
              <div className="jv-clock">
                <span className="label">Bids close in</span>
                <span className="jv-clock-n num" aria-live="off">
                  {protoClock(AUCTION_MS - t)}
                </span>
                <span className="jv-bar" aria-hidden="true">
                  <span style={{ width: `${(t / AUCTION_MS) * 100}%` }} />
                </span>
              </div>
              <ul className="jv-sealed" aria-label="Sealed bids">
                {job.offers.map((o) => {
                  const inNow = (o.arrivesAtSec * 1000) / SPEED <= t;
                  return (
                    <li key={o.id} className={inNow ? "is-in" : ""}>
                      <span className="mono">Bid {o.seq}</span>
                      <span className="small">{inNow ? `Sealed at T + ${String(Math.floor(o.arrivesAtSec / 60)).padStart(2, "0")}:${String(o.arrivesAtSec % 60).padStart(2, "0")}` : "Waiting"}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        )}

        {closed && job.phase !== "cancelled" && <BidTable job={job} />}

        {job.phase === "running" && (
          <section className="card" aria-labelledby="jv-run">
            <div className="card-head">
              <h2 id="jv-run" className="nb-h">
                Progress
              </h2>
              <span className="small muted">Execution compressed for the demo</span>
            </div>
            <div className="card-body ap-stack">
              <div className="jv-progress">
                <span className="num jv-pct">{Math.floor(progress * 100)}%</span>
                <span className="jv-bar" role="progressbar" aria-valuenow={Math.floor(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Rows done">
                  <span style={{ width: `${progress * 100}%` }} />
                </span>
              </div>
              <dl className="ap-kv small">
                <div>
                  <dt>Provider</dt>
                  <dd>{swapped ? job.replacement!.to : winner?.provider}</dd>
                </div>
                <div>
                  <dt>Lease</dt>
                  <dd className="num">
                    {leaseNow} of {leases}
                  </dd>
                </div>
                <div>
                  <dt>Promised by</dt>
                  <dd>T + {winner ? minutesLabel(winner.deliveryMin) : "?"}</dd>
                </div>
                <div>
                  <dt>Succeeded / failed</dt>
                  <dd className="num">
                    {done.toLocaleString("en-US")} / {failedNow}
                  </dd>
                </div>
              </dl>
            </div>
          </section>
        )}

        {job.replacement && (job.phase === "running" ? swapped : job.phase === "delivered" || job.phase === "final") && (
          <section className="card jv-swap" aria-labelledby="jv-swap">
            <div className="card-head">
              <h2 id="jv-swap" className="nb-h">
                Replacement
              </h2>
            </div>
            <div className="card-body small">
              {job.replacement.from} stopped renewing its lease at row{" "}
              <span className="num">{job.replacement.atRow.toLocaleString("en-US")}</span>. {job.replacement.to} took the remaining rows at
              its own bid, as you allowed.
            </div>
          </section>
        )}

        {(job.phase === "delivered" || job.phase === "final") && (
          <section className="card" aria-labelledby="jv-next">
            <div className="card-head">
              <h2 id="jv-next" className="nb-h">
                Done
              </h2>
            </div>
            <div className="card-body small ap-stack">
              <p>Open the Results tab for the outputs, the receipt and the invoice.</p>
            </div>
          </section>
        )}

        {(job.phase === "no-award" || job.phase === "cancelled") && (
          <section className="card" aria-labelledby="jv-ref">
            <div className="card-head">
              <h2 id="jv-ref" className="nb-h">
                Refunded
              </h2>
            </div>
            <div className="card-body ap-stack small">
              <p>
                <Usdg micro={job.budget} /> is back in your wallet. Nothing was charged.
              </p>
              <div className="ap-actions">
                <Link href="/app/new" className="btn btn-secondary">
                  New batch
                </Link>
              </div>
            </div>
          </section>
        )}

        <section className="card" aria-labelledby="jv-det">
          <div className="card-head">
            <h2 id="jv-det" className="nb-h">
              Details
            </h2>
          </div>
          <div className="card-body">
            <dl className="ap-kv small">
              <div>
                <dt>File</dt>
                <dd>{job.fileName}</dd>
              </div>
              <div>
                <dt>Digest</dt>
                <dd className="mono">{short(job.digest, 8, 6)}</dd>
              </div>
              <div>
                <dt>Regions</dt>
                <dd>{job.regions.length ? job.regions.join(", ") : "Any"}</dd>
              </div>
              <div>
                <dt>Replacement</dt>
                <dd>{job.allowReplace ? "Allowed" : "Not allowed"}</dd>
              </div>
              <div>
                <dt>No award by</dt>
                <dd>T + 05:00 {job.phase === "auction" && !job.winner && closed && <span className="muted">({protoClock(NO_AWARD_MS - t)} left)</span>}</dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
    </div>
  );
}

function BidTable({ job }: { job: Job }) {
  const ranked = rankOffers(job.offers);
  const VERDICT: Record<string, string> = {
    eligible: "Eligible",
    "over-budget": "Over budget",
    "too-late": "Too late",
    region: "Outside region",
  };
  const order = [...job.offers].sort((a, b) => {
    const ra = ranked.indexOf(a);
    const rb = ranked.indexOf(b);
    if (ra !== -1 && rb !== -1) return ra - rb;
    if (ra !== -1) return -1;
    if (rb !== -1) return 1;
    return a.seq - b.seq;
  });
  return (
    <section className="card" aria-labelledby="jv-bids">
      <div className="card-head">
        <h2 id="jv-bids" className="nb-h">
          Bids, opened at close
        </h2>
      </div>
      <ul className="jv-bids">
        {order.map((o) => {
          const won = o.id === job.winner;
          return (
            <li key={o.id} className={won ? "is-won" : o.verdict !== "eligible" ? "is-out" : ""}>
              <div>
                <span className="jv-bid-name">{o.provider}</span>
                <span className="small muted">
                  {o.region} · by T + {minutesLabel(o.deliveryMin)}
                </span>
              </div>
              <div className="jv-bid-r">
                <Usdg micro={o.maxBill} />
                <span className={`chip ${won ? "chip-pink" : o.verdict === "eligible" ? "chip-neutral" : "chip-danger"}`}>
                  {won ? "Won" : VERDICT[o.verdict]}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------- Results ----------------

function Results({ job, now }: { job: Job; now: number }) {
  const router = useRouter();
  const [shown, setShown] = useState(12);
  const [challenging, setChallenging] = useState(false);
  const deliveredAt = job.createdAt + AUCTION_MS + RUN_MS;
  const challengeEnds = deliveredAt + CHALLENGE_MS;
  const left = Math.max(0, challengeEnds - now);
  const failed = new Set(job.failedIds.map((f) => f.id));
  const okIds = job.ids.filter((i) => !failed.has(i));
  const inTok = job.parts.reduce((a, p) => a + p.inputTokens, 0);
  const outTok = job.parts.reduce((a, p) => a + p.outputTokens, 0);
  const budget = Number(job.budget);
  const pct = (v: string) => `${Math.max(0.8, (Number(v) / budget) * 100)}%`;

  function receipt() {
    return {
      job_id: job.id,
      chain_id: CHAIN_ID,
      model: job.model,
      file_sha256: job.digest,
      window_hours: job.windowH,
      rows_succeeded: okIds.length,
      rows_failed: job.failedIds.length,
      input_tokens: inTok,
      output_tokens: outTok,
      parts: job.parts.map((p) => ({
        provider: p.provider,
        rows: p.rows,
        rate_in_per_1m: formatMicro(String(p.rateIn)),
        rate_out_per_1m: formatMicro(String(p.rateOut)),
        provider_credit: formatMicro(p.credit),
      })),
      protocol_fee: formatMicro(job.fee),
      charge: formatMicro(job.charge),
      refund: formatMicro(job.refund),
      delivered_at: new Date(deliveredAt).toISOString(),
      challenge_window_ends: new Date(challengeEnds).toISOString(),
      provider_signature: `0x${job.id.replace("job_", "")}${"0".repeat(8)}…`,
      note: "Prototype receipt. The signature is a placeholder.",
    };
  }

  function downloadResults() {
    const lines = okIds.map((cid) =>
      JSON.stringify({
        custom_id: cid,
        response: { status_code: 200, body: { choices: [{ index: 0, message: { role: "assistant", content: sampleOutput(cid) } }] } },
      }),
    );
    downloadText(`${job.id}-results.jsonl`, lines.join("\n"));
  }

  function downloadErrors() {
    const lines = job.failedIds.map((f) => JSON.stringify({ custom_id: f.id, error: { message: f.reason } }));
    downloadText(`${job.id}-errors.jsonl`, lines.join("\n"));
  }

  function downloadInvoice() {
    const rows = [
      ["item", "provider", "rows", "input_tokens", "output_tokens", "amount_usdg"],
      ...job.parts.map((p) => ["Provider credit", p.provider, p.rows, p.inputTokens, p.outputTokens, formatMicro(p.credit).replace(/,/g, "")]),
      ["Protocol fee 5%", "", "", "", "", formatMicro(job.fee).replace(/,/g, "")],
      ["Total charge", "", "", "", "", formatMicro(job.charge).replace(/,/g, "")],
      ["Refunded to wallet", "", "", "", "", formatMicro(job.refund).replace(/,/g, "")],
    ];
    downloadText(`${job.id}-invoice.csv`, rows.map((r) => r.join(",")).join("\n"), "text/csv");
  }

  async function retryFailed() {
    const text = retryBatch(
      job.failedIds.map((f) => f.id),
      job.model,
    );
    const batch = await parseBatch(`${job.id}-retry.jsonl`, text);
    // Suggest twice the market estimate, at least 0.01 USDG. Unused budget comes back anyway.
    const est = estimateFor(job.model, job.windowH, batch.inputTokens, batch.maxOutputTokens) ?? BigInt(10_000);
    const suggested = est * BigInt(2) > BigInt(10_000) ? est * BigInt(2) : BigInt(10_000);
    updateDraft({
      batch,
      source: "retry",
      model: job.model,
      windowH: job.windowH,
      budget: formatMicro(suggested).replace(/,/g, ""),
      regions: job.regions,
    });
    router.push("/app/new");
  }

  return (
    <div className="rs-grid">
      <section className="card rs-bill" aria-labelledby="rs-bill">
        <div className="card-head">
          <h2 id="rs-bill" className="nb-h">
            What you paid
          </h2>
          <span className="small muted">From a budget of {formatMicro(job.budget)} USDG</span>
        </div>
        <div className="card-body ap-stack">
          <div className="rs-total">
            <span className="label">Charge</span>
            <Usdg micro={job.charge} className="rs-big" />
          </div>
          <div className="meter" aria-hidden="true">
            <span className="seg-provider" style={{ width: pct(job.credit) }} />
            <span className="seg-fee" style={{ width: pct(job.fee) }} />
            <span className="seg-returned" style={{ width: pct(job.refund) }} />
          </div>
          <dl className="ap-kv small">
            {job.parts.map((p) => (
              <div key={p.provider}>
                <dt>
                  <span className="legend-dot seg-provider" aria-hidden="true" /> {p.provider}
                  <br />
                  <span className="muted num">
                    {p.inputTokens.toLocaleString("en-US")} in × {formatMicro(String(p.rateIn))} + {p.outputTokens.toLocaleString("en-US")} out ×{" "}
                    {formatMicro(String(p.rateOut))} per 1M
                  </span>
                </dt>
                <dd>
                  <Usdg micro={p.credit} />
                </dd>
              </div>
            ))}
            <div>
              <dt>
                <span className="legend-dot seg-fee" aria-hidden="true" /> Protocol fee, 5%
              </dt>
              <dd>
                <Usdg micro={job.fee} />
              </dd>
            </div>
            <div>
              <dt>
                <span className="legend-dot seg-returned" aria-hidden="true" /> Returned to your wallet
              </dt>
              <dd>
                <Usdg micro={job.refund} />
              </dd>
            </div>
          </dl>
          <p className="help">Failed rows are not billed. Token counts come from the provider&apos;s signed receipt.</p>
        </div>
      </section>

      <section className="card rs-challenge" aria-labelledby="rs-ch">
        <div className="card-head">
          <h2 id="rs-ch" className="nb-h">
            Challenge window
          </h2>
          {job.phase === "final" ? <span className="chip chip-success">Settled</span> : job.challenge ? <span className="chip chip-warning">Under review</span> : null}
        </div>
        <div className="card-body ap-stack small">
          {job.phase === "final" ? (
            <p>
              The window closed{job.closedEarly ? " early in the demo" : ""}. {formatMicro(job.credit)} USDG went to the provider and{" "}
              {formatMicro(job.fee)} USDG to the protocol.
            </p>
          ) : job.challenge ? (
            <>
              <p>
                You challenged this job: <strong>{job.challenge.reason}</strong>
                {job.challenge.rows && (
                  <>
                    {" "}
                    for <span className="mono">{job.challenge.rows}</span>
                  </>
                )}
                .
              </p>
              <p className="muted">Two of three reviewers decide. The charge stays in escrow until they do.</p>
            </>
          ) : (
            <>
              <p>
                <span className="rs-left num">
                  {Math.floor(left / 3600_000)}h {String(Math.floor((left % 3600_000) / 60_000)).padStart(2, "0")}m
                </span>{" "}
                left to challenge. Ends {new Date(challengeEnds).toLocaleString("en-US", { weekday: "short", hour: "2-digit", minute: "2-digit" })}.
              </p>
              <p className="muted">Challenge if outputs are empty, wrong for the request, or rows are missing.</p>
              <div className="ap-actions rs-ch-actions">
                <button type="button" className="btn btn-ghost" onClick={() => endChallengeWindow(job.id)}>
                  End window now (demo)
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setChallenging(true)}>
                  Open a challenge
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      <section className="card rs-files" aria-labelledby="rs-files">
        <div className="card-head">
          <h2 id="rs-files" className="nb-h">
            Files
          </h2>
        </div>
        <ul className="rs-file-list">
          <li>
            <div>
              <span className="mono">results.jsonl</span>
              <span className="small muted num">{okIds.length.toLocaleString("en-US")} rows, in your file&apos;s order</span>
            </div>
            <button type="button" className="btn btn-secondary" onClick={downloadResults}>
              Download<span className="sr-only"> results</span>
            </button>
          </li>
          <li>
            <div>
              <span className="mono">errors.jsonl</span>
              <span className="small muted num">
                {job.failedIds.length} failed {job.failedIds.length === 1 ? "row" : "rows"}, not billed
              </span>
            </div>
            <button type="button" className="btn btn-secondary" onClick={downloadErrors} disabled={!job.failedIds.length}>
              Download<span className="sr-only"> errors</span>
            </button>
          </li>
          <li>
            <div>
              <span className="mono">receipt.json</span>
              <span className="small muted">Signed by the provider, token counts per row</span>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => downloadText(`${job.id}-receipt.json`, JSON.stringify(receipt(), null, 2), "application/json")}
            >
              Download<span className="sr-only"> receipt</span>
            </button>
          </li>
          <li>
            <div>
              <span className="mono">invoice.csv</span>
              <span className="small muted">Line items for your books</span>
            </div>
            <button type="button" className="btn btn-secondary" onClick={downloadInvoice}>
              Download<span className="sr-only"> invoice</span>
            </button>
          </li>
        </ul>
        {job.failedIds.length > 0 && (
          <div className="card-body rs-retry">
            <p className="small">
              {job.failedIds.length} {job.failedIds.length === 1 ? "row" : "rows"} failed. Run them again as a new job.
            </p>
            <button type="button" className="btn btn-primary" onClick={retryFailed}>
              Retry failed rows
            </button>
          </div>
        )}
      </section>

      <section className="card rs-out" aria-labelledby="rs-out">
        <div className="card-head">
          <h2 id="rs-out" className="nb-h">
            Outputs
          </h2>
          <span className="small muted">Example outputs</span>
        </div>
        <ol className="rs-rows">
          {job.ids.slice(0, shown).map((cid) => {
            const f = job.failedIds.find((x) => x.id === cid);
            return (
              <li key={cid} className={f ? "is-failed" : ""}>
                <span className="mono small">{cid}</span>
                <span>{f ? f.reason : sampleOutput(cid)}</span>
                {f && <span className="chip chip-danger">Failed</span>}
              </li>
            );
          })}
        </ol>
        {shown < job.ids.length && (
          <div className="card-body rs-more">
            <button type="button" className="btn btn-ghost" onClick={() => setShown((n) => n + 24)}>
              Show more ({(job.ids.length - shown).toLocaleString("en-US")} left)
            </button>
          </div>
        )}
      </section>

      <Dialog open={challenging} onClose={() => setChallenging(false)} title="Open a challenge">
        <ChallengeForm
          onCancel={() => setChallenging(false)}
          onSubmit={(reason, rows) => {
            fileChallenge(job.id, reason, rows);
            setChallenging(false);
          }}
        />
      </Dialog>
    </div>
  );
}

function ChallengeForm({ onCancel, onSubmit }: { onCancel: () => void; onSubmit: (reason: string, rows: string) => void }) {
  const [reason, setReason] = useState("");
  const [rows, setRows] = useState("");
  const [err, setErr] = useState(false);
  const formId = useId();
  return (
    <form
      className="ap-stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!reason) return setErr(true);
        onSubmit(reason, rows.trim());
      }}
    >
      <fieldset className="nb-fieldset">
        <legend className="field-label">What is wrong?</legend>
        <div className="ch-reasons">
          {["Outputs are empty or cut off", "Outputs do not match the requests", "Rows are missing from the results"].map((r) => (
            <label key={r} className="nb-check ch-reason">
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
        <span className="help">Leave empty to challenge the whole job.</span>
      </div>
      <p className="help">Three reviewers look at the receipt and the outputs. Two of them have to agree.</p>
      <div className="ap-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          Submit challenge
        </button>
      </div>
    </form>
  );
}
