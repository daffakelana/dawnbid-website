"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { PILOT_JOB_LIMIT, WINDOWS_H, type WindowH } from "@/lib/dawnbid";
import { MODELS } from "@/lib/models";
import {
  addDemoUsdg,
  addPolicy,
  CHAIN_NAME,
  formatMicro,
  hex,
  inChallenge,
  openHolds,
  parseMicro,
  policyCap,
  REGIONS,
  resetDemo,
  revokePolicy,
  short,
  useAppState,
  type Entry,
  type LedgerKind,
  type Policy,
  type Region,
} from "@/lib/store";
import { CopyText, Dialog, Empty, Icon, Kv, Loading, Meta, PageHead, Section, Still, Usdg, type IconName } from "./ui";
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

const KIND_ICON: Record<LedgerKind, IconName> = {
  hold: "lock",
  refund: "refund",
  charge: "receipt",
  settled: "checkCircle",
  gas: "gas",
  "demo-deposit": "plus",
  withdraw: "arrowUpRight",
  policy: "key",
};

const HISTORY_ROWS = 8;

/** Ledger kinds that change the available balance. Charges come out of a hold instead. */
const MOVES_BALANCE: LedgerKind[] = ["hold", "refund", "demo-deposit", "withdraw"];

const FILTERS: { id: "all" | LedgerKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "hold", label: "Holds" },
  { id: "refund", label: "Refunds" },
  { id: "charge", label: "Charges" },
  { id: "demo-deposit", label: "Deposits" },
  { id: "gas", label: "Gas" },
];

const dateTime = (t: number) =>
  new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function WalletPage() {
  const s = useAppState();
  const [signing, setSigning] = useState(false);
  const [filter, setFilter] = useState<"all" | LedgerKind>("all");
  const [policyOpen, setPolicyOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [all, setAll] = useState(false);

  if (!s.hydrated) return <Loading what="wallet" />;

  if (!s.session) {
    return (
      <div className="ap-page">
        <PageHead title="Wallet" />
        <div className="wl-signin">
          <Still name="coins-fund" className="wl-signin-art" />
          <div className="wl-signin-copy">
            <h2 className="ap-h2">Balances, holds and refunds.</h2>
            <p className="ap-p">Sign a message to read them on {CHAIN_NAME}. Signing in can&apos;t spend.</p>
            <div className="ap-actions">
              <button type="button" className="lp-btn lp-btn-primary lp-btn-lg" onClick={() => setSigning(true)}>
                Sign in with Ethereum
              </button>
              <Link href="/app" className="lp-btn lp-btn-lg">
                Browse the market
              </Link>
            </div>
          </div>
        </div>
        <SignInDialog open={signing} onClose={() => setSigning(false)} />
      </div>
    );
  }

  const holds = openHolds(s);
  const review = inChallenge(s);
  const avail = BigInt(s.usdg);
  const total = avail + holds + review;
  const share = (n: bigint) => (total > BigInt(0) ? Number((n * BigInt(10000)) / total) / 100 : 0);
  const entries = s.ledger.filter((e) => filter === "all" || e.kind === filter);
  // Net counts only what moved the available balance. A charge is paid out of a hold
  // that already left the balance, so counting it again would double it.
  const net = entries.reduce((acc, e) => (MOVES_BALANCE.includes(e.kind) ? acc + BigInt(e.amount) : acc), BigInt(0));
  const charged = entries.reduce((acc, e) => (e.kind === "charge" ? acc - BigInt(e.amount) : acc), BigInt(0));
  const gasOut = entries.reduce((acc, e) => acc + (e.kind === "gas" || e.kind === "policy" ? e.eth ?? 0 : 0), 0);

  return (
    <div className="ap-page">
      <PageHead
        title="Wallet"
        context={
          <span className="ap-metas">
            <Meta icon="wallet" label="Address">
              <span className="ap-id">{short(s.session.address, 10, 6)}</span>
            </Meta>
            <Meta icon="chain" label="Network">
              {CHAIN_NAME}
            </Meta>
            <Meta icon="clock" label="Session ends">
              {new Date(s.session.expiresAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
            </Meta>
          </span>
        }
        actions={
          <>
            <button type="button" className="lp-btn" onClick={() => addDemoUsdg()}>
              <Icon name="plus" />
              Add 10 demo USDG
            </button>
            <button type="button" className="lp-btn lp-btn-quiet" onClick={() => setResetOpen(true)}>
              <Icon name="retry" />
              Reset demo
            </button>
          </>
        }
      />

      <section className="wl-money" aria-labelledby="wl-total">
        <div className="wl-total">
          <p id="wl-total" className="ap-label">
            Total USDG
          </p>
          <p className="wl-total-v num">
            {formatMicro(total)}
            <span className="unit">USDG</span>
          </p>
        </div>
        <div className="wl-split" aria-hidden="true">
          {avail > BigInt(0) && <span className="is-avail" style={{ flexGrow: share(avail) }} />}
          {holds > BigInt(0) && <span className="is-hold" style={{ flexGrow: share(holds) }} />}
          {review > BigInt(0) && <span className="is-review" style={{ flexGrow: share(review) }} />}
        </div>
        <dl className="wl-parts">
          <div>
            <dt>
              <span className="wl-key is-avail" aria-hidden="true" />
              Available
            </dt>
            <dd>
              <Usdg micro={avail} />
            </dd>
          </div>
          <div>
            <dt>
              <span className="wl-key is-hold" aria-hidden="true" />
              Held in escrow
            </dt>
            <dd>
              <Usdg micro={holds} />
            </dd>
            <dd className="ap-note">
              <Meta icon="lock">Pilot limit 1,000</Meta>
            </dd>
          </div>
          <div>
            <dt>
              <span className="wl-key is-review" aria-hidden="true" />
              Under review
            </dt>
            <dd>
              <Usdg micro={review} />
            </dd>
            <dd className="ap-note">
              <Meta icon="flag">24 h to challenge</Meta>
            </dd>
          </div>
        </dl>
        <dl className="wl-side">
          <div>
            <dt>
              <Icon name="gas" size={14} />
              Gas
            </dt>
            <dd className="num">
              {s.eth.toFixed(6)}
              <span className="unit">ETH</span>
            </dd>
            <dd className={s.eth < 0.0005 ? "wl-low" : "ap-note"}>{s.eth < 0.0005 ? "Low. Top up ETH to sign." : "For signatures only."}</dd>
          </div>
          <div>
            <dt>
              <Icon name="shield" size={14} />
              Payouts and bond
            </dt>
            <dd className="num">
              0.000000<span className="unit">USDG</span>
            </dd>
            <dd className="ap-note">
              GPU wallets only. <Link href="/app/provider/bond">Bond</Link>
            </dd>
          </div>
        </dl>
      </section>

      <Section
        id="wl-hist"
        title="History"
        aside={
          <div className="seg" role="radiogroup" aria-label="Show history of kind">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" role="radio" aria-checked={filter === f.id} onClick={() => setFilter(f.id)}>
                {f.label}
              </button>
            ))}
          </div>
        }
      >
        {entries.length === 0 ? (
          <Empty
            title={s.ledger.length ? "Nothing of this kind yet" : "No activity yet"}
            action={
              s.ledger.length ? (
                <button type="button" className="lp-btn" onClick={() => setFilter("all")}>
                  Show all
                </button>
              ) : (
                <Link href="/app/new?example=1" className="lp-btn lp-btn-primary">
                  Start with the example file
                </Link>
              )
            }
          >
            {s.ledger.length ? "None of this kind." : "Fund a job to see holds and refunds here."}
          </Empty>
        ) : (
          <>
            <div className="ap-table-wrap">
              <table className="ap-table is-stack wl-table">
                <caption className="sr-only">Wallet history, newest first</caption>
                <thead>
                  <tr>
                    <th scope="col">What</th>
                    <th scope="col">When</th>
                    <th scope="col">Tx</th>
                    <th scope="col" className="r">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(all ? entries : entries.slice(0, HISTORY_ROWS)).map((e) => (
                    <HistoryRow key={e.id} e={e} />
                  ))}
                </tbody>
              </table>
            </div>
            <p className="wl-sum">
              <span className="wl-sum-l">
                {entries.length} {entries.length === 1 ? "entry" : "entries"}
                {entries.length > HISTORY_ROWS && (
                  <button type="button" className="ap-link" aria-expanded={all} onClick={() => setAll((v) => !v)}>
                    {all ? "Show fewer" : `Show all ${entries.length}`}
                  </button>
                )}
              </span>
              <span className="num">
                {filter === "charge" ? (
                  <>Charged {formatMicro(charged)} USDG from holds</>
                ) : (
                  <>
                    Net {net > BigInt(0) ? "+" : ""}
                    {formatMicro(net)} USDG
                  </>
                )}
                {gasOut > 0 && <>, gas -{gasOut.toFixed(6)} ETH</>}
              </span>
            </p>
          </>
        )}
      </Section>

      <Section
        id="wl-pol"
        title="Agent policies"
        aside={
          <button type="button" className="lp-btn lp-btn-sm" onClick={() => setPolicyOpen(true)}>
            <Icon name="plus" />
            New policy
          </button>
        }
      >
        {s.policies.length === 0 ? (
          <Empty
            title="No policies yet"
            action={
              <button type="button" className="lp-btn lp-btn-primary" onClick={() => setPolicyOpen(true)}>
                Create a policy
              </button>
            }
          >
            Until then, every payment needs your signature.
          </Empty>
        ) : (
          <ul className="wl-pols">
            {s.policies.map((p) => (
              <PolicyRow key={p.id} p={p} />
            ))}
          </ul>
        )}
      </Section>

      <Dialog open={policyOpen} onClose={() => setPolicyOpen(false)} title="New spending policy" wide>
        <PolicyForm onDone={() => setPolicyOpen(false)} />
      </Dialog>

      <Dialog open={resetOpen} onClose={() => setResetOpen(false)} title="Reset the demo?">
        <div className="ap-stack">
          <p className="ap-p">Clears jobs, history and policies in this browser and sets the balance to 24.500000 USDG. Can&apos;t be undone.</p>
          <div className="ap-actions is-end">
            <button type="button" className="lp-btn" onClick={() => setResetOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="lp-btn lp-btn-primary"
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
    <tr>
      <td className="ap-td-main">
        <span className="ap-cell-main">
          <span className="wl-kind">
            <Icon name={KIND_ICON[e.kind]} size={14} />
            {KIND[e.kind]}
          </span>
          <span>
            {e.note}
            {e.jobId && (
              <>
                {" · "}
                <Link href={`/app/jobs/${e.jobId}`} className="ap-id">
                  {e.jobId}
                </Link>
              </>
            )}
          </span>
        </span>
      </td>
      <td data-k="When" className="wl-when">
        {dateTime(e.at)}
      </td>
      <td data-k="Transaction">
        {e.tx ? (
          <span className="wl-tx">
            <CopyText value={e.tx} display={short(e.tx, 8, 4)} label="transaction hash" />
            <span className="chip chip-success">
              <span className="dot" aria-hidden="true" />
              Confirmed
            </span>
          </span>
        ) : (
          <span className="ap-note">{n > BigInt(0) ? "Off the bill" : "From the hold"}</span>
        )}
      </td>
      <td data-k="Amount" className={`r wl-amt${n > BigInt(0) ? " is-in" : ""}${e.kind === "charge" ? " is-from-hold" : ""}`}>
        {e.kind === "gas" || e.kind === "policy" ? (
          <span className="num">
            -{(e.eth ?? 0).toFixed(6)}
            <span className="unit">ETH</span>
          </span>
        ) : e.kind === "settled" ? (
          <span className="ap-note">From escrow</span>
        ) : (
          <Usdg micro={n} sign />
        )}
      </td>
    </tr>
  );
}

function PolicyRow({ p }: { p: Policy }) {
  const [open, setOpen] = useState(false);
  const expired = Date.now() > p.expiresAt;
  const live = !p.revoked && !expired;
  const cap = BigInt(policyCap(p));
  const models = p.models.length === MODELS.length ? "Any model" : p.models.map((m) => MODELS.find((x) => x.id === m)?.name ?? m).join(", ");
  const until = new Date(p.expiresAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return (
    <li className={`wl-pol${live ? "" : " is-off"}`}>
      <div className="wl-pol-main">
        <div className="wl-pol-name">
          <span className="ap-h3">{p.agent}</span>
          <span className={`chip ${p.revoked ? "chip-neutral" : expired ? "chip-warning" : "chip-success"}`}>
            <span className="dot" aria-hidden="true" />
            {p.revoked ? "Revoked" : expired ? "Expired" : "Active"}
          </span>
        </div>
        <p className="wl-pol-terms">
          <Usdg micro={p.perJob} /> a job, <Usdg micro={cap} /> total
        </p>
        <span className="ap-metas">
          <Meta icon="cpu" label="Models">
            {models}
          </Meta>
          {p.maxWindowH && (
            <Meta icon="clock" label="Longest window">
              {p.maxWindowH} h
            </Meta>
          )}
          <Meta icon="globe" label="Regions">
            {p.regions?.length ? p.regions.join(", ") : "Any"}
          </Meta>
          <Meta icon="calendar" label="Ends">
            {until}
          </Meta>
        </span>
      </div>
      <div className="wl-pol-left">
        <span className="ap-label">Budget left</span>
        <Usdg micro={live ? cap : BigInt(0)} />
      </div>
      <div className="wl-pol-act">
        <button type="button" className="ap-link" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          Activity
          <Icon name="chevronDown" size={14} className={`wl-chev${open ? " is-open" : ""}`} />
          <span className="sr-only"> for {p.agent}</span>
        </button>
        {live && (
          <button type="button" className="lp-btn lp-btn-sm" onClick={() => revokePolicy(p.id)}>
            Revoke<span className="sr-only"> policy for {p.agent}</span>
          </button>
        )}
      </div>
      {open && (
        <div className="wl-pol-log">
          <Kv
            rows={[
              ...(p.revokedAt ? [{ k: dateTime(p.revokedAt), v: "Revoked. Funded jobs keep running." }] : []),
              { k: dateTime(p.createdAt), v: <>Signed{p.tx && <> · <CopyText value={p.tx} display={short(p.tx, 8, 4)} label="signing transaction" /></>}</> },
            ]}
          />
          <p className="ap-metas">
            <span className="ap-note">No bookings yet.</span>
            {p.sessionKey && (
              <Meta icon="key" label="Session key">
                <span className="ap-id">{short(p.sessionKey, 8, 6)}</span>
              </Meta>
            )}
          </p>
        </div>
      )}
    </li>
  );
}

function PolicyForm({ onDone }: { onDone: () => void }) {
  const id = useId();
  const [step, setStep] = useState<"edit" | "review">("edit");
  const [agent, setAgent] = useState("");
  const [perJob, setPerJob] = useState("5.00");
  const [lifetime, setLifetime] = useState("20.00");
  const [concurrent, setConcurrent] = useState("2");
  const [days, setDays] = useState("7");
  const [maxWindow, setMaxWindow] = useState<WindowH>(24);
  const [regions, setRegions] = useState<Region[]>([]);
  const [models, setModels] = useState<string[]>(MODELS.map((m) => m.id));
  const [canStop, setCanStop] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const sessionKey = useMemo(() => `0x${hex(32)}`, []);
  const digest = useMemo(() => `0x${hex(32)}`, []);

  const pj = parseMicro(perJob);
  const lt = parseMicro(lifetime);
  const d = Number(days);
  const n = Number(concurrent);

  function check() {
    const er: Record<string, string> = {};
    if (!agent.trim()) er.agent = "Name the agent.";
    if (pj === null || pj <= BigInt(0)) er.perJob = "Enter an amount in USDG, like 5.00.";
    else if (pj > PILOT_JOB_LIMIT) er.perJob = "The pilot allows up to 25 USDG a job.";
    if (lt === null || lt <= BigInt(0)) er.lifetime = "Enter an amount in USDG, like 20.00.";
    else if (pj !== null && lt < pj) er.lifetime = "Must be at least the per job cap.";
    if (!Number.isInteger(n) || n < 1 || n > 10) er.concurrent = "From 1 to 10 jobs at once.";
    if (!Number.isInteger(d) || d < 1 || d > 30) er.days = "From 1 to 30 days.";
    if (!models.length) er.models = "Pick at least one model.";
    setErrors(er);
    return Object.keys(er).length === 0;
  }

  function sign() {
    addPolicy({
      agent: agent.trim(),
      perJob: pj!.toString(),
      lifetime: lt!.toString(),
      models,
      regions,
      maxWindowH: maxWindow,
      concurrent: n,
      canStop,
      sessionKey,
      digest,
      expiresAt: Date.now() + d * 86_400_000,
    });
    onDone();
  }

  const input = (key: string, label: string, value: string, set: (v: string) => void, opts: { mode?: "decimal" | "numeric"; unit?: string; placeholder?: string; help?: string } = {}) => (
    <div className="field">
      <label className="field-label" htmlFor={`${id}-${key}`}>
        {label}
      </label>
      <div className={opts.unit ? "ap-input-unit" : undefined}>
        <input
          id={`${id}-${key}`}
          className="input"
          value={value}
          inputMode={opts.mode}
          placeholder={opts.placeholder}
          aria-invalid={!!errors[key]}
          aria-describedby={errors[key] ? `${id}-${key}-e` : opts.help ? `${id}-${key}-h` : undefined}
          onChange={(e) => set(e.target.value)}
        />
        {opts.unit && <span className="unit">{opts.unit}</span>}
      </div>
      {errors[key] ? (
        <span id={`${id}-${key}-e`} className="field-error">
          {errors[key]}
        </span>
      ) : (
        opts.help && (
          <span id={`${id}-${key}-h`} className="help">
            {opts.help}
          </span>
        )
      )}
    </div>
  );

  const modelText = models.length === MODELS.length ? "Any model" : models.map((m) => MODELS.find((x) => x.id === m)?.name ?? m).join(", ");

  if (step === "review") {
    return (
      <div className="ap-stack">
        <Kv
          rows={[
            { k: "Agent", v: agent.trim() },
            { k: "Session key", v: <span className="ap-id">{short(sessionKey, 10, 8)}</span> },
            { k: "Per job cap", v: <Usdg micro={pj!} /> },
            { k: "Lifetime cap", v: <Usdg micro={lt!} /> },
            { k: "Jobs at once", v: n },
            { k: "Models", v: modelText },
            { k: "Regions", v: regions.length ? regions.join(", ") : "Any" },
            { k: "Longest window", v: `${maxWindow} h` },
            { k: "Can stop its jobs", v: canStop ? "Yes" : "No" },
            { k: "Ends", v: new Date(Date.now() + d * 86_400_000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) },
            { k: "Terms digest", v: <span className="ap-id">{short(digest, 10, 8)}</span> },
          ]}
        />
        <p className="ap-note wl-formula">
          <Icon name="info" size={14} />
          It can&apos;t withdraw, change payouts, raise limits or add keys. Revoke any time.
        </p>
        <div className="ap-actions is-end">
          <button type="button" className="lp-btn" onClick={() => setStep("edit")}>
            Back
          </button>
          <button type="button" className="lp-btn lp-btn-primary" onClick={sign}>
            Sign policy
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="ap-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (check()) setStep("review");
      }}
    >
      {input("agent", "Agent name", agent, setAgent, { placeholder: "nightly-evals" })}
      <div className="wl-form-two">
        {input("perJob", "Per job cap", perJob, setPerJob, { mode: "decimal", unit: "USDG", help: "Max ceiling per job." })}
        {input("lifetime", "Lifetime cap", lifetime, setLifetime, {
          mode: "decimal",
          unit: "USDG",
          help: pj && lt && lt >= pj ? `About ${(lt / pj).toString()} jobs.` : "Most it can ever spend.",
        })}
        {input("concurrent", "Jobs at once", concurrent, setConcurrent, { mode: "numeric" })}
        {input("days", "Valid for", days, setDays, { mode: "numeric", unit: "days" })}
      </div>
      <div className="field">
        <span className="field-label" id={`${id}-win`}>
          Longest window
        </span>
        <div className="seg" role="radiogroup" aria-labelledby={`${id}-win`}>
          {WINDOWS_H.map((w) => (
            <button key={w} type="button" role="radio" aria-checked={maxWindow === w} onClick={() => setMaxWindow(w)}>
              {w} h
            </button>
          ))}
        </div>
      </div>
      <fieldset className="ap-fieldset">
        <legend>Regions</legend>
        <div className="wl-checks">
          {REGIONS.map((r) => (
            <label key={r} className="ap-check">
              <input type="checkbox" checked={regions.includes(r)} onChange={(e) => setRegions((cur) => (e.target.checked ? [...cur, r] : cur.filter((x) => x !== r)))} />
              {r}
            </label>
          ))}
        </div>
        <span className="help">None ticked means any.</span>
      </fieldset>
      <fieldset className="ap-fieldset">
        <legend>Models</legend>
        <div className="wl-checks is-models">
          {MODELS.map((m) => (
            <label key={m.id} className="ap-check">
              <input type="checkbox" checked={models.includes(m.id)} onChange={(e) => setModels((cur) => (e.target.checked ? [...cur, m.id] : cur.filter((x) => x !== m.id)))} />
              {m.name}
            </label>
          ))}
        </div>
        {errors.models && <span className="field-error">{errors.models}</span>}
      </fieldset>
      <label className="ap-check">
        <input type="checkbox" checked={canStop} onChange={(e) => setCanStop(e.target.checked)} />
        Can stop its own jobs
      </label>
      <div className="ap-actions is-end">
        <button type="button" className="lp-btn" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="lp-btn lp-btn-primary">
          Review terms
        </button>
      </div>
    </form>
  );
}
