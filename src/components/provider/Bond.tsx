"use client";

import { useId, useState } from "react";
import { CopyText, Dialog, Empty, Icon, Kv, Meta, PageHead, Section, Usdg } from "@/components/app/ui";
import { parseUsdg } from "@/lib/dawnbid";
import { short } from "@/lib/store";
import {
  addEvidence,
  bondFree,
  bondLocked,
  bondPending,
  CHALLENGE_MS,
  depositBond,
  finishAt,
  leaseCredit,
  leasePhase,
  lockedLeases,
  poolOf,
  REVIEW_MS,
  span,
  usd,
  utcDay,
  withdrawBond,
  withdrawReason,
  type Dispute,
  type Move,
  type ProviderState,
} from "@/lib/provider";
import { modelName, Note, ProviderGate, ProviderNav, useProviderView, usdgText, Word } from "./shared";

export function ProviderBond() {
  return (
    <>
      <PageHead
        title="Bond"
        context="Each award locks 10% of its ceiling until it settles."
      />
      <ProviderNav />
      <ProviderGate what="your bond">
        <Body />
      </ProviderGate>
    </>
  );
}

function Body() {
  const { s, now } = useProviderView();
  return (
    <div className="ap-cols">
      <div>
        <Totals s={s} now={now} />
        <Locked s={s} now={now} />
        <Cases s={s} now={now} />
        <Movements s={s} />
      </div>
      <aside className="ap-side">
        <MoveForm s={s} now={now} />
      </aside>
    </div>
  );
}

function Totals({ s, now }: { s: ProviderState; now: number }) {
  const free = bondFree(s, now);
  const locked = bondLocked(s, now);
  const pending = bondPending(s);
  const count = lockedLeases(s, now).length;
  const total = s.bondTotal;
  const part = (v: number) => (total > 0 ? Math.max(0, v) / total : 0);
  return (
    <Section id="pd-total" title="Where your bond is">
      {total === 0 ? (
        <Empty art="coins-fund" title="No bond yet">
          Deposit USDG to start bidding.
        </Empty>
      ) : (
        <div className="ap-stack">
          <div>
            <p className="ap-label">Bond account</p>
            <p className="ap-big">
              <Usdg micro={usd(total)} />
            </p>
          </div>
          <div>
            <div className="pd-split" role="img" aria-label={`Free ${usdgText(free)}, locked ${usdgText(locked)}, held ${usdgText(pending)}`}>
              <span className="is-free" style={{ flexGrow: part(free) }} />
              <span className="is-locked" style={{ flexGrow: part(locked) }} />
              {pending > 0 && <span className="is-pending" style={{ flexGrow: part(pending) }} />}
            </div>
            <ul className="pd-legend">
              <li>
                <i className="is-free" />
                Free
              </li>
              <li>
                <i className="is-locked" />
                Locked
              </li>
              {pending > 0 && (
                <li>
                  <i className="is-pending" />
                  Held
                </li>
              )}
            </ul>
          </div>
          <Kv
            total
            rows={[
              { k: <Meta icon="unlock">Free</Meta>, v: <Usdg micro={usd(Math.max(0, free))} /> },
              { k: <Meta icon="lock">{`Locked, ${count} ${count === 1 ? "award" : "awards"}`}</Meta>, v: <Usdg micro={usd(locked)} /> },
              { k: <Meta icon="gavel">Held by cases</Meta>, v: <Usdg micro={usd(pending)} /> },
              { k: "Total", v: <Usdg micro={usd(total)} /> },
            ]}
          />
          <Note>Covers bids up to {usdgText(Math.max(0, free) * 10)} max bill.</Note>
        </div>
      )}
    </Section>
  );
}

function Locked({ s, now }: { s: ProviderState; now: number }) {
  const list = lockedLeases(s, now).sort((a, b) => b.awardedAt - a.awardedAt);
  return (
    <Section id="pd-locked" title="Locked per award">
      {list.length === 0 ? (
        <Empty title="Nothing locked">Bonds lock on a win.</Empty>
      ) : (
        <div className="ap-table-wrap">
          <table className="ap-table is-stack">
            <thead>
              <tr>
                <th>Award</th>
                <th className="r">Ceiling</th>
                <th className="r">Bond</th>
                <th>Releases</th>
              </tr>
            </thead>
            <tbody>
              {list.map((l) => {
                const ph = leasePhase(s, l, now);
                const pool = poolOf(s, l.poolId);
                return (
                  <tr key={l.id}>
                    <td className="ap-td-main">
                      <div className="ap-cell-main">
                        <span className="ap-id">{l.jobId}</span>
                        <span>
                          {modelName(l.modelId)} on {pool?.name ?? "a removed pool"}
                        </span>
                      </div>
                    </td>
                    <td data-k="Ceiling" className="r">
                      <Usdg micro={usd(l.ceiling)} />
                    </td>
                    <td data-k="Bond" className="r">
                      <Usdg micro={usd(l.bond)} />
                    </td>
                    <td data-k="Releases">
                      {ph === "running" ? (
                        <>
                          <Word>Running</Word>
                          <span className="pd-sub">24 h after delivery</span>
                        </>
                      ) : (
                        <>
                          <Word>Challenge window</Word>
                          <span className="pd-sub">in {span(finishAt(l) + CHALLENGE_MS - now)}</span>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function Cases({ s, now }: { s: ProviderState; now: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const d = open ? s.disputes.find((x) => x.id === open) : undefined;
  return (
    <section className="ap-sec" aria-labelledby="cases-h" id="cases" style={{ scrollMarginTop: 80 }}>
      <div className="ap-sec-head">
        <h2 id="cases-h" className="ap-h2">
          Open cases
        </h2>
        <div className="ap-sec-aside">72 h, 2 of 3 decide</div>
      </div>
      {s.disputes.length === 0 ? (
        <Empty title="No open cases">Challenges show here.</Empty>
      ) : (
        <div className="ap-table-wrap">
          <table className="ap-table is-stack">
            <thead>
              <tr>
                <th>Case</th>
                <th>Votes</th>
                <th>Decision due</th>
                <th className="r">Held</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {s.disputes.map((c) => {
                const l = s.leases.find((x) => x.id === c.leaseId);
                const due = c.openedAt + REVIEW_MS;
                return (
                  <tr key={c.id}>
                    <td className="ap-td-main">
                      <div className="ap-cell-main">
                        <span>
                          {c.reason}, <span className="ap-id">{l?.jobId}</span>
                        </span>
                        <span className="pd-metas">
                          <span className="ap-id">{c.id}</span>
                          {c.evidence.length > 0 && (
                            <Meta icon="file" label="Your evidence">
                              {c.evidence.length} added
                            </Meta>
                          )}
                        </span>
                      </div>
                    </td>
                    <td data-k="Votes">
                      <Word tone="warn">{c.votes} of 3 voted</Word>
                    </td>
                    <td data-k="Decision due">
                      <Meta icon="calendar" label="Decision due">
                        in {span(due - now)}
                      </Meta>
                      <span className="pd-sub">{utcDay(due)}</span>
                    </td>
                    <td data-k="Held" className="r">
                      <Usdg micro={usd(l?.bond ?? 0)} />
                      <span className="pd-sub">+ {usdgText(l ? leaseCredit(l) : 0)} payout</span>
                    </td>
                    <td className="ap-td-act r">
                      <button type="button" className="lp-btn lp-btn-sm" onClick={() => setOpen(c.id)}>
                        <Icon name="upload" />
                        Add evidence
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div style={{ marginTop: 16 }}>
      </div>
      <Dialog open={!!d} onClose={() => setOpen(null)} title="Add evidence">
        {d && <EvidenceForm d={d} onDone={() => setOpen(null)} />}
      </Dialog>
    </section>
  );
}

function EvidenceForm({ d, onDone }: { d: Dispute; onDone: () => void }) {
  const uid = useId();
  const [note, setNote] = useState("");
  const [digest, setDigest] = useState<string | null>(null);
  const err = note.trim().length < 10 ? "At least 10 characters." : null;
  const [tried, setTried] = useState(false);
  if (digest) {
    return (
      <div className="ap-stack">
        <div className="ap-alert is-good" role="status">
          <div>
            <strong>Evidence recorded.</strong> Only its digest is shared. The case clock did not restart.
          </div>
        </div>
        <Kv rows={[{ k: "Evidence digest", v: <CopyText value={digest} display={short(digest, 10, 6)} label="evidence digest" /> }]} />
        <div className="ap-actions is-end">
          <button type="button" className="lp-btn" onClick={onDone}>
            Done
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
        setTried(true);
        if (err) return;
        setDigest(addEvidence(d.id, note.trim()));
      }}
    >
      <p className="ap-p">
        <span className="ap-id">{d.id}</span>: {d.reason.toLowerCase()}
      </p>
      <div className="field">
        <label htmlFor={`${uid}-note`}>Evidence</label>
        <textarea
          id={`${uid}-note`}
          className="input"
          rows={4}
          style={{ height: "auto", padding: "10px 12px" }}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-invalid={tried && !!err}
          placeholder="Signed receipts for rows 1 to 3,000 and the manifest access log"
        />
        {tried && err ? <span className="field-error">{err}</span> : <span className="help">Only a digest is shared.</span>}
      </div>
      <div className="ap-actions is-end">
        <button type="button" className="lp-btn" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="lp-btn lp-btn-primary">
          Record evidence
        </button>
      </div>
    </form>
  );
}

const MOVE_WORD: Record<Move["kind"], string> = { deposit: "Deposit", withdraw: "Withdrawal", payout: "Payout" };
const MOVE_ICON = { deposit: "download", withdraw: "upload", payout: "coins" } as const;

function Movements({ s }: { s: ProviderState }) {
  return (
    <Section id="pd-moves" title="Movements">
      {s.moves.length === 0 ? (
        <Empty title="No movements yet">Deposits and payouts show here.</Empty>
      ) : (
        <div className="ap-table-wrap">
          <table className="ap-table is-stack">
            <thead>
              <tr>
                <th>Date</th>
                <th>What</th>
                <th>Transaction</th>
                <th className="r">Amount</th>
              </tr>
            </thead>
            <tbody>
              {s.moves.map((m) => (
                <tr key={m.id}>
                  <td className="ap-td-main">{utcDay(m.at)}</td>
                  <td data-k="What">
                    <Meta icon={MOVE_ICON[m.kind]}>{MOVE_WORD[m.kind]}</Meta>
                  </td>
                  <td data-k="Transaction">
                    <CopyText value={m.tx} display={short(m.tx, 10, 6)} label="transaction hash" />
                  </td>
                  <td data-k="Amount" className="r">
                    <Usdg micro={usd(m.kind === "withdraw" ? -m.amount : m.amount)} sign />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function MoveForm({ s, now }: { s: ProviderState; now: number }) {
  const uid = useId();
  const [mode, setMode] = useState<"deposit" | "withdraw">("deposit");
  const [amount, setAmount] = useState("");
  const [done, setDone] = useState<Move | null>(null);
  const [fail, setFail] = useState<string | null>(null);
  const free = bondFree(s, now);
  const parsed = parseUsdg(amount);
  const micro = parsed === null ? null : Number(parsed);
  const shapeErr = amount.trim() === "" ? null : micro === null ? "Up to 6 decimals." : null;
  const why =
    micro === null || shapeErr
      ? null
      : mode === "withdraw"
        ? withdrawReason(s, micro, now)
        : micro <= 0
          ? "Enter an amount above zero."
          : micro > s.walletUsdg
            ? `Wallet holds ${usdgText(s.walletUsdg)}.`
            : null;
  const ok = micro !== null && micro > 0 && !shapeErr && !why;
  const freeAfter = Math.max(0, free) + (ok && micro ? (mode === "deposit" ? micro : -micro) : 0);
  const walletAfter = s.walletUsdg + (ok && micro ? (mode === "deposit" ? -micro : micro) : 0);

  return (
    <div className="ap-box ap-stack">
      <h2 className="ap-h3">Move USDG</h2>
      <div className="seg" role="radiogroup" aria-label="Direction">
        {(["deposit", "withdraw"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => {
              setMode(m);
              setDone(null);
              setFail(null);
            }}
          >
            {m === "deposit" ? "Deposit" : "Withdraw"}
          </button>
        ))}
      </div>
      <form
        className="ap-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!ok || micro === null) return;
          const r = mode === "deposit" ? depositBond(micro) : withdrawBond(micro);
          if (r.ok) {
            setDone(r.move);
            setFail(null);
            setAmount("");
          } else setFail(r.text);
        }}
      >
        <div className="field">
          <label htmlFor={`${uid}-amt`}>Amount</label>
          <div className="ap-input-unit">
            <input
              id={`${uid}-amt`}
              className="input"
              inputMode="decimal"
              placeholder="0.000000"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setDone(null);
                setFail(null);
              }}
              aria-invalid={!!(shapeErr || why)}
              aria-describedby={`${uid}-amt-h`}
            />
            <span className="unit">USDG</span>
          </div>
          <span id={`${uid}-amt-h`} className={shapeErr || why ? "field-error" : "help"}>
            {shapeErr ?? why ?? (
              <>
                {mode === "deposit" ? "From your payout wallet. " : "Only free bond can leave. "}
                <button
                  type="button"
                  className="ap-link"
                  style={{ fontSize: 12.5 }}
                  onClick={() => setAmount(((mode === "deposit" ? s.walletUsdg : Math.max(0, free)) / 1e6).toFixed(6))}
                >
                  Use max
                </button>
              </>
            )}
          </span>
        </div>
        <Kv
          rows={[
            { k: <Meta icon="unlock">Free bond after</Meta>, v: <Usdg micro={usd(freeAfter)} /> },
            { k: <Meta icon="wallet">Wallet after</Meta>, v: <Usdg micro={usd(walletAfter)} /> },
          ]}
        />
        <button type="submit" className="lp-btn lp-btn-primary" disabled={!ok}>
          {mode === "deposit" ? "Deposit" : "Withdraw"}
          {ok && micro ? ` ${(micro / 1e6).toFixed(6)} USDG` : ""}
        </button>
        {fail && (
          <div className="ap-alert is-bad" role="alert">
            <div>{fail}</div>
          </div>
        )}
        {done && (
          <div className="ap-alert is-good" role="status">
            <div>
              <strong>{done.kind === "deposit" ? "Deposited" : "Withdrawn"} {usdgText(done.amount)}.</strong>{" "}
              <CopyText value={done.tx} display={short(done.tx, 8, 4)} label="transaction hash" />
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
