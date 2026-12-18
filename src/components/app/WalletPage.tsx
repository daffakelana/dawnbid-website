"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { PILOT_JOB_LIMIT } from "@/lib/dawnbid";
import { MODELS } from "@/lib/models";
import {
  addDemoUsdg,
  addPolicy,
  CHAIN_NAME,
  formatMicro,
  inChallenge,
  openHolds,
  parseMicro,
  resetDemo,
  revokePolicy,
  short,
  useAppState,
  type Entry,
  type LedgerKind,
} from "@/lib/store";
import { CopyText, Dialog, Empty, Loading, PageHead, Usdg } from "./ui";
import { SignInDialog } from "./Wallet";

const KIND: Record<LedgerKind, string> = {
  hold: "Escrow hold",
  refund: "Refund",
  charge: "Charge",
  settled: "Settlement",
  gas: "Network gas",
  "demo-deposit": "Deposit",
  withdraw: "Withdrawal",
  policy: "Policy",
};

const HISTORY_FILTERS: { id: "all" | LedgerKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "hold", label: "Holds" },
  { id: "refund", label: "Refunds" },
  { id: "charge", label: "Charges" },
  { id: "gas", label: "Gas" },
];

export function WalletPage() {
  const s = useAppState();
  const [signing, setSigning] = useState(false);
  const [filter, setFilter] = useState<"all" | LedgerKind>("all");
  const [policyOpen, setPolicyOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  if (!s.hydrated) return <Loading what="wallet" />;

  if (!s.session) {
    return (
      <div className="ap-page">
        <PageHead label="Wallet" title="Balances and history" />
        <div className="card">
          <Empty
            title="Sign in to see your wallet"
            action={
              <button type="button" className="btn btn-primary" onClick={() => setSigning(true)}>
                Sign in with Ethereum
              </button>
            }
          >
            DawnBid reads your USDG and ETH on {CHAIN_NAME} after you sign in. Signing in does not let anyone spend.
          </Empty>
        </div>
        <SignInDialog open={signing} onClose={() => setSigning(false)} />
      </div>
    );
  }

  const holds = openHolds(s);
  const review = inChallenge(s);
  const entries = s.ledger.filter((e) => filter === "all" || e.kind === filter);

  return (
    <div className="ap-page">
      <PageHead
        label="Wallet"
        title="Balances and history"
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => addDemoUsdg()}>
              Add 10 demo USDG
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setResetOpen(true)}>
              Reset demo
            </button>
          </>
        }
      >
        <span className="mono">{short(s.session.address, 10, 6)}</span> on {CHAIN_NAME}. Session ends{" "}
        {new Date(s.session.expiresAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}.
      </PageHead>

      <div className="wl-bal">
        <div className="card wl-main">
          <span className="label">Available USDG</span>
          <Usdg micro={s.usdg} className="wl-big" />
          <span className="small muted">In your wallet, ready to fund a job</span>
        </div>
        <div className="card wl-cell">
          <span className="label">Held for open jobs</span>
          <Usdg micro={holds} />
          <span className="small muted">Pilot limit: 1,000 USDG in open holds</span>
        </div>
        <div className="card wl-cell">
          <span className="label">In challenge window</span>
          <Usdg micro={review} />
          <span className="small muted">Charged, paid out after 24 h</span>
        </div>
        <div className="card wl-cell">
          <span className="label">Network gas</span>
          <span className="num">
            {s.eth.toFixed(6)}
            <span className="unit">ETH</span>
          </span>
          <span className={`small ${s.eth < 0.0005 ? "wl-low" : "muted"}`}>{s.eth < 0.0005 ? "Running low" : "Pays for signatures on chain"}</span>
        </div>
        <div className="card wl-cell wl-provider">
          <span className="label">Provider payouts and bond</span>
          <span className="num">
            0.000000<span className="unit">USDG</span>
          </span>
          <span className="small muted">Only for wallets that run a GPU pool</span>
        </div>
      </div>

      <div className="wl-grid">
        <section className="card" aria-labelledby="wl-hist">
          <div className="card-head">
            <h2 id="wl-hist" className="nb-h">
              History
            </h2>
            <div className="seg" role="tablist" aria-label="Filter history">
              {HISTORY_FILTERS.map((f) => (
                <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          {entries.length === 0 ? (
            <Empty
              title={s.ledger.length ? "Nothing of this kind yet" : "No activity yet"}
              action={
                !s.ledger.length && (
                  <Link href="/app/new" className="btn btn-primary">
                    Start a batch
                  </Link>
                )
              }
            >
              {s.ledger.length
                ? "Try another filter."
                : "Holds, refunds, charges and gas appear here after you fund your first job."}
            </Empty>
          ) : (
            <ul className="wl-list">
              {entries.map((e) => (
                <HistoryRow key={e.id} e={e} />
              ))}
            </ul>
          )}
        </section>

        <section className="card wl-policies" aria-labelledby="wl-pol">
          <div className="card-head">
            <h2 id="wl-pol" className="nb-h">
              Agent spending policies
            </h2>
            <button type="button" className="btn btn-secondary" onClick={() => setPolicyOpen(true)}>
              New policy
            </button>
          </div>
          <div className="card-body ap-stack small">
            <p className="muted">
              An agent connected over MCP can fund jobs only inside a policy you sign. Everything else needs your own
              signature.
            </p>
            {s.policies.length === 0 ? (
              <p className="wl-none">No policies. Agents can quote and upload, but not spend.</p>
            ) : (
              <ul className="wl-pol-list">
                {s.policies.map((p) => {
                  const expired = Date.now() > p.expiresAt;
                  return (
                    <li key={p.id} className={p.revoked || expired ? "is-off" : ""}>
                      <div className="wl-pol-top">
                        <strong>{p.agent}</strong>
                        <span className={`chip ${p.revoked ? "chip-neutral" : expired ? "chip-warning" : "chip-success"}`}>
                          {p.revoked ? "Revoked" : expired ? "Expired" : "Active"}
                        </span>
                      </div>
                      <span className="muted num">
                        Up to {formatMicro(p.perJob)} per job · {formatMicro(p.perDay)} per day
                      </span>
                      <span className="muted">
                        {p.models.length === MODELS.length ? "Any model" : p.models.map((m) => MODELS.find((x) => x.id === m)?.name ?? m).join(", ")}
                        {" · until "}
                        {new Date(p.expiresAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </span>
                      {!p.revoked && !expired && (
                        <button type="button" className="btn btn-ghost wl-revoke" onClick={() => revokePolicy(p.id)}>
                          Revoke<span className="sr-only"> policy for {p.agent}</span>
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>

      <Dialog open={policyOpen} onClose={() => setPolicyOpen(false)} title="New spending policy">
        <PolicyForm onDone={() => setPolicyOpen(false)} />
      </Dialog>

      <Dialog open={resetOpen} onClose={() => setResetOpen(false)} title="Reset the demo?">
        <div className="ap-stack">
          <p className="small muted">
            This clears the jobs, history, policies and draft saved in this browser, signs you out and puts the demo
            balance back to 24.500000 USDG. It cannot be undone.
          </p>
          <div className="ap-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setResetOpen(false)}>
              Keep everything
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                resetDemo();
                setResetOpen(false);
              }}
            >
              Reset demo
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

function HistoryRow({ e }: { e: Entry }) {
  const n = BigInt(e.amount);
  return (
    <li className="wl-row">
      <span className={`wl-kind is-${e.kind}`}>{KIND[e.kind]}</span>
      <span className="wl-note">
        <span>{e.note}</span>
        <span className="small muted">
          {new Date(e.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
          {e.jobId && (
            <>
              {" · "}
              <Link href={`/app/jobs/${e.jobId}`} className="mono">
                {e.jobId}
              </Link>
            </>
          )}
        </span>
      </span>
      <span className="wl-tx">
        {e.tx ? (
          <>
            <CopyText value={e.tx} display={short(e.tx, 8, 4)} label="transaction hash" />
            <span className="small wl-ok">Confirmed</span>
          </>
        ) : (
          <span className="small muted">Taken from the hold</span>
        )}
      </span>
      <span className={`wl-amt num ${n > BigInt(0) ? "is-in" : ""}`}>
        {e.kind === "gas" || e.kind === "policy" ? (
          <>
            -{(e.eth ?? 0).toFixed(6)}
            <span className="unit">ETH</span>
          </>
        ) : e.kind === "settled" ? (
          <span className="small muted">From escrow</span>
        ) : (
          <>
            {n > BigInt(0) ? "+" : ""}
            {formatMicro(n)}
            <span className="unit">USDG</span>
          </>
        )}
      </span>
    </li>
  );
}

function PolicyForm({ onDone }: { onDone: () => void }) {
  const id = useId();
  const [agent, setAgent] = useState("");
  const [perJob, setPerJob] = useState("5.00");
  const [perDay, setPerDay] = useState("20.00");
  const [days, setDays] = useState("7");
  const [models, setModels] = useState<string[]>(MODELS.map((m) => m.id));
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    const pj = parseMicro(perJob);
    const pd = parseMicro(perDay);
    const d = Number(days);
    if (!agent.trim()) er.agent = "Name the agent so you can recognise it later.";
    if (pj === null || pj <= BigInt(0)) er.perJob = "Enter an amount.";
    else if (pj > PILOT_JOB_LIMIT) er.perJob = "Up to 25 USDG per job in the pilot.";
    if (pd === null || pd <= BigInt(0)) er.perDay = "Enter an amount.";
    else if (pj !== null && pd < pj) er.perDay = "The daily limit must be at least the per job limit.";
    if (!Number.isInteger(d) || d < 1 || d > 30) er.days = "From 1 to 30 days.";
    if (!models.length) er.models = "Pick at least one model.";
    setErrors(er);
    if (Object.keys(er).length) return;
    addPolicy({
      agent: agent.trim(),
      perJob: pj!.toString(),
      perDay: pd!.toString(),
      models,
      expiresAt: Date.now() + d * 86_400_000,
    });
    onDone();
  }

  const field = (key: string, label: string, value: string, set: (v: string) => void, opts: { mode?: "decimal" | "numeric"; unit?: string; placeholder?: string } = {}) => (
    <div className="field">
      <label htmlFor={`${id}-${key}`}>{label}</label>
      <div className={opts.unit ? "nb-money" : undefined}>
        <input
          id={`${id}-${key}`}
          className="input"
          value={value}
          inputMode={opts.mode}
          placeholder={opts.placeholder}
          aria-invalid={!!errors[key]}
          aria-describedby={errors[key] ? `${id}-${key}-e` : undefined}
          onChange={(e) => set(e.target.value)}
        />
        {opts.unit && <span className="nb-money-unit">{opts.unit}</span>}
      </div>
      {errors[key] && (
        <span id={`${id}-${key}-e`} className="field-error">
          {errors[key]}
        </span>
      )}
    </div>
  );

  return (
    <form className="ap-stack" onSubmit={submit} noValidate>
      {field("agent", "Agent name", agent, setAgent, { placeholder: "Agent name" })}
      <div className="pf-two">
        {field("perJob", "Per job", perJob, setPerJob, { mode: "decimal", unit: "USDG" })}
        {field("perDay", "Per day", perDay, setPerDay, { mode: "decimal", unit: "USDG" })}
      </div>
      {field("days", "Valid for, in days", days, setDays, { mode: "numeric" })}
      <fieldset className="nb-fieldset">
        <legend className="field-label">Models it may use</legend>
        <div className="pf-models">
          {MODELS.map((m) => (
            <label key={m.id} className="nb-check">
              <input
                type="checkbox"
                checked={models.includes(m.id)}
                onChange={(e) => setModels((cur) => (e.target.checked ? [...cur, m.id] : cur.filter((x) => x !== m.id)))}
              />
              {m.name}
            </label>
          ))}
        </div>
        {errors.models && <span className="field-error">{errors.models}</span>}
      </fieldset>
      <p className="ap-demo-note small">Signing the policy costs a little ETH gas. You can revoke it at any time.</p>
      <div className="ap-actions">
        <button type="button" className="btn btn-secondary" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          Sign policy
        </button>
      </div>
    </form>
  );
}
