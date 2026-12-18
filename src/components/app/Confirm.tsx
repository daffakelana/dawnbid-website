"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getModel } from "@/lib/models";
import {
  CHAIN_ID,
  CHAIN_NAME,
  createJob,
  estimateFor,
  formatMicro,
  openHolds,
  OPEN_HOLD_LIMIT,
  parseMicro,
  short,
  useAppState,
} from "@/lib/store";
import { draftProblems } from "./NewBatch";
import { Dialog, Empty, FlowSteps, Loading, PageHead, Usdg } from "./ui";
import { SignInDialog } from "./Wallet";

const GAS_ESTIMATE = "0.000041";

export function Confirm() {
  const s = useAppState();
  const router = useRouter();
  const [ack, setAck] = useState(false);
  const [signing, setSigning] = useState(false);
  const [funding, setFunding] = useState<"idle" | "sign" | "pending">("idle");
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);

  if (!s.hydrated) return <Loading what="your draft" />;
  // The draft is cleared once the job exists, so show this while the job page loads.
  if (opening) return <Loading what="your job" />;
  const d = s.draft;
  const problems = draftProblems(d, s.usdg);

  if (problems.length || !d.batch) {
    return (
      <div className="ap-page">
        <PageHead label="New batch" title="Confirm and fund" actions={<FlowSteps current={2} reachable={0} />} />
        <div className="card">
          <Empty
            title="Nothing to fund yet"
            action={
              <Link href="/app/new" className="btn btn-primary">
                Back to the batch
              </Link>
            }
          >
            {problems[0] ?? "Start a new batch."}
          </Empty>
        </div>
      </div>
    );
  }

  const m = getModel(d.model)!;
  const budget = parseMicro(d.budget)!;
  const est = estimateFor(d.model, d.windowH, d.batch.inputTokens, d.batch.maxOutputTokens)!;
  const holdsAfter = openHolds(s) + budget;
  const overHolds = holdsAfter > OPEN_HOLD_LIMIT;

  function start() {
    setError(null);
    if (!ack) {
      setError("Tick the box about prompt visibility to continue.");
      return;
    }
    if (!s.session) {
      setSigning(true);
      return;
    }
    setFunding("sign");
  }

  function sendFunding() {
    setFunding("pending");
    setTimeout(() => {
      setOpening(true);
      const r = createJob();
      if (!r.ok) {
        setOpening(false);
        setFunding("idle");
        setError(r.error);
        return;
      }
      router.push(`/app/jobs/${r.id}`);
    }, 1400);
  }

  return (
    <div className="ap-page">
      <PageHead label="New batch" title="Confirm and fund" actions={<FlowSteps current={2} reachable={2} />}>
        Check every line. Funding locks the budget in escrow on {CHAIN_NAME}, then providers have two minutes to bid.
      </PageHead>

      <div className="cf-grid">
        <section className="card" aria-labelledby="cf-job">
          <div className="card-head">
            <h2 id="cf-job" className="nb-h">
              The job
            </h2>
            <Link href="/app/new" className="btn btn-ghost">
              Edit
            </Link>
          </div>
          <div className="card-body">
            <dl className="ap-kv">
              <div>
                <dt>Network</dt>
                <dd>
                  {CHAIN_NAME} <span className="mono muted">chain {CHAIN_ID}</span>
                </dd>
              </div>
              <div>
                <dt>Payer</dt>
                <dd className={s.session ? "mono" : "muted"}>{s.session ? short(s.session.address, 8, 6) : "Sign in to set"}</dd>
              </div>
              <div>
                <dt>File</dt>
                <dd>
                  {d.batch.fileName}
                  <br />
                  <span className="small muted num">{d.batch.rows.toLocaleString("en-US")} rows</span>
                </dd>
              </div>
              <div>
                <dt>File digest</dt>
                <dd className="mono small">sha256 {short(d.batch.digest, 10, 8)}</dd>
              </div>
              <div>
                <dt>Model</dt>
                <dd>
                  {m.name} <span className="small muted mono">{m.revision}</span>
                </dd>
              </div>
              <div>
                <dt>Deadline</dt>
                <dd>
                  {d.windowH}h after funding
                  <br />
                  <span className="small muted">Nothing delivered by then plus 1h: full refund</span>
                </dd>
              </div>
              <div>
                <dt>Regions</dt>
                <dd>{d.regions.length ? d.regions.join(", ") : "Any"}</dd>
              </div>
              <div>
                <dt>Replacement provider</dt>
                <dd>{d.allowReplace ? "Allowed" : "Not allowed"}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="card cf-money" aria-labelledby="cf-pay">
          <div className="card-head">
            <h2 id="cf-pay" className="nb-h">
              Money
            </h2>
          </div>
          <div className="card-body ap-stack">
            <dl className="ap-kv">
              <div>
                <dt>Locked in escrow now</dt>
                <dd>
                  <Usdg micro={budget} className="cf-big" />
                </dd>
              </div>
              <div>
                <dt>Market estimate, max</dt>
                <dd>
                  <Usdg micro={est} />
                </dd>
              </div>
              <div>
                <dt>Protocol fee</dt>
                <dd>5% of the provider credit, included</dd>
              </div>
              <div>
                <dt>Network gas</dt>
                <dd className="num">
                  about {GAS_ESTIMATE} <span className="unit">ETH</span>
                </dd>
              </div>
              <div>
                <dt>Wallet after funding</dt>
                <dd>
                  <Usdg micro={BigInt(s.usdg) - budget} />
                </dd>
              </div>
              <div>
                <dt>Open holds after funding</dt>
                <dd className={overHolds ? "cf-bad" : ""}>
                  <Usdg micro={holdsAfter} /> <span className="small muted">of 1,000 limit</span>
                </dd>
              </div>
            </dl>
            <ul className="cf-rules small">
              <li>You pay only for tokens used, at the winning bid, never more than its max bill.</li>
              <li>You can cancel for a full refund until the auction awards a provider.</li>
              <li>After delivery you have 24 hours to challenge the results.</li>
            </ul>
            <label className="cf-ack">
              <input type="checkbox" checked={ack} onChange={(e) => {
                  setAck(e.target.checked);
                  setError(null);
                }} />
              <span>
                I understand the winning provider can read my prompts, and this file has no sensitive or personal data.
              </span>
            </label>
            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}
            <button type="button" className="btn btn-primary btn-lg cf-go" onClick={start} disabled={overHolds}>
              {s.session ? `Sign and lock ${formatMicro(budget)} USDG` : "Sign in to fund"}
            </button>
            <p className="help">Funding needs your signature. Agents can fund only under a spending policy you set in Wallet.</p>
          </div>
        </section>
      </div>

      <SignInDialog open={signing} onClose={() => setSigning(false)} onDone={() => setFunding("sign")} />

      <Dialog open={funding !== "idle"} onClose={() => funding === "sign" && setFunding("idle")} title="Fund escrow">
        <div className="ap-stack">
          <p className="muted small">Your wallet asks you to approve this transaction.</p>
          <dl className="ap-kv small">
            <div>
              <dt>Action</dt>
              <dd>Lock budget in DawnBid escrow</dd>
            </div>
            <div>
              <dt>Amount</dt>
              <dd>
                <Usdg micro={budget} />
              </dd>
            </div>
            <div>
              <dt>Network fee</dt>
              <dd className="num">~{GAS_ESTIMATE} ETH</dd>
            </div>
            <div>
              <dt>Network</dt>
              <dd>{CHAIN_NAME}</dd>
            </div>
          </dl>
          <p className="ap-demo-note small">Prototype: the transaction is simulated and nothing leaves a real wallet.</p>
          {funding === "pending" ? (
            <p className="cf-pending" role="status">
              <span className="ap-spinner" aria-hidden="true" />
              Waiting for confirmation on {CHAIN_NAME}
            </p>
          ) : (
            <div className="ap-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setFunding("idle")}>
                Reject
              </button>
              <button type="button" className="btn btn-primary" onClick={sendFunding}>
                Approve
              </button>
            </div>
          )}
        </div>
      </Dialog>
    </div>
  );
}
