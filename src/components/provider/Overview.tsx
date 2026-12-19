"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { CopyText, Dialog, Empty, Facts, Icon, Kv, Meta, PageHead, Section, Still, Usdg } from "@/components/app/ui";
import { short } from "@/lib/store";
import {
  addSlot,
  ago,
  atRisk,
  bondFree,
  bondLocked,
  bondPending,
  claimEarnings,
  earnings,
  extendOffer,
  heartbeatAge,
  isSilent,
  lastProbe,
  leaseMaxCredit,
  leasePhase,
  poolHealth,
  poolOf,
  probes,
  projectedFinish,
  PROVIDER_ADDRESS,
  restartRunner,
  REVIEW_MS,
  rowsDone,
  slotsInUse,
  span,
  usd,
  utcDay,
  utcTime,
  type Move,
  type Pool,
  type ProviderState,
  type Tone,
} from "@/lib/provider";
import { modelName, n, Note, Progress, ProviderGate, ProviderNav, useProviderView, usdgText, Word } from "./shared";

const H = 3_600_000;

export function ProviderOverview() {
  return (
    <>
      <PageHead
        title="Provide GPUs"
        context="Example data."
        actions={
          <Link className="lp-btn" href="/app/provider/auctions">
            Open auctions
          </Link>
        }
      />
      <ProviderNav />
      <ProviderGate what="your provider console">
        <Body />
      </ProviderGate>
    </>
  );
}

function Body() {
  const { s, now } = useProviderView();
  if (s.pools.length === 0) {
    return (
      <Empty
        art="provider-rack"
        title="No GPU pools yet"
        action={
          <Link className="lp-btn lp-btn-primary" href="/app/provider/setup">
            Add a pool
          </Link>
        }
      >
        Add a pool to start bidding.
      </Empty>
    );
  }
  return (
    <div className="ap-cols">
      <div>
        <Attention s={s} now={now} />
        <Running s={s} now={now} />
        <HealthTable s={s} now={now} />
        <Earnings s={s} now={now} />
      </div>
      <aside className="ap-side">
        <SideSummary s={s} now={now} />
      </aside>
    </div>
  );
}

// ---------- needs attention ----------

type Item = { key: string; tone: Tone | "win"; word: string; what: ReactNode; why: ReactNode; act: ReactNode };

function useRestart() {
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => {
      restartRunner(busy);
      setBusy(null);
    }, 1200);
    return () => clearTimeout(t);
  }, [busy]);
  return { busy, restart: setBusy };
}

function RestartButton({ pool, busy, onRestart }: { pool: Pool; busy: string | null; onRestart: (id: string) => void }) {
  const on = busy === pool.id;
  return (
    <button type="button" className="lp-btn lp-btn-sm" onClick={() => onRestart(pool.id)} disabled={on} aria-live="polite">
      <Icon name="retry" />
      {on ? "Restarting" : "Restart runner"}
    </button>
  );
}

function Attention({ s, now }: { s: ProviderState; now: number }) {
  const { busy, restart } = useRestart();
  const [claimed, setClaimed] = useState<Move | null>(null);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 5000);
    return () => clearTimeout(t);
  }, [note]);
  const items: Item[] = [];
  const e = earnings(s, now);

  if (e.claimable > 0) {
    items.push({
      key: "claim",
      tone: "win",
      word: "Ready",
      what: `${usdgText(e.claimable)} to claim`,
      why: (
        <Meta icon="coins" label="Paid to">
          {short(PROVIDER_ADDRESS)}
        </Meta>
      ),
      act: (
        <button
          type="button"
          className="lp-btn lp-btn-sm lp-btn-primary"
          onClick={() => {
            const m = claimEarnings();
            setClaimed(m);
          }}
        >
          Claim
        </button>
      ),
    });
  }

  for (const l of s.leases) {
    if (!atRisk(s, l, now)) continue;
    const pool = poolOf(s, l.poolId);
    const done = rowsDone(l, now, pool);
    const proj = projectedFinish(s, l, now);
    const stalled = !Number.isFinite(proj);
    // A stalled lease is folded into its pool row below, which carries the restart.
    if (stalled && pool && !poolHealth(pool, now).ready) continue;
    const free = pool ? pool.slots - slotsInUse(s, pool.id, now) : 0;
    items.push({
      key: `risk-${l.id}`,
      tone: "warn",
      word: stalled ? "Stalled" : "At risk",
      what: `${l.jobId} may miss its deadline`,
      why: (
        <span className="pd-metas">
          <Meta icon="rows" label="Rows">
            {n(done)} of {n(l.rows)}
          </Meta>
          <Meta icon="clock" label="Deadline">
            {stalled ? `${utcTime(l.deadline)}, no heartbeat` : `${span(proj - l.deadline)} late at this pace`}
          </Meta>
        </span>
      ),
      act:
        stalled && pool ? (
          <RestartButton pool={pool} busy={busy} onRestart={restart} />
        ) : (
          <button
            type="button"
            className="lp-btn lp-btn-sm"
            disabled={free <= 0}
            onClick={() => setNote(addSlot(l.id) ? `${l.jobId} now runs on ${l.slots + 1} slots.` : "No free slot.")}
          >
            <Icon name="plus" />
            {free > 0 ? "Add a slot" : "No free slot"}
          </button>
        ),
    });
  }

  for (const p of s.pools) {
    const h = poolHealth(p, now);
    if (p.stage !== "approved" || h.ready) continue;
    const stuck = s.leases.filter((l) => l.poolId === p.id && leasePhase(s, l, now) === "running").length;
    items.push({
      key: `pool-${p.id}`,
      tone: "bad",
      word: h.word,
      what: `${p.name} gets no new awards`,
      why: stuck ? `${h.detail} ${stuck} ${stuck === 1 ? "lease" : "leases"} stalled.` : h.detail,
      act: <RestartButton pool={p} busy={busy} onRestart={restart} />,
    });
  }

  for (const o of s.offers) {
    const left = o.expiresAt - now;
    if (left > 2 * H) continue;
    const pool = poolOf(s, o.poolId);
    items.push({
      key: `offer-${o.id}`,
      tone: left <= 0 ? "bad" : "warn",
      word: left <= 0 ? "Expired" : "Expiring",
      what: left <= 0 ? `Offer on ${pool?.name ?? "a pool"} expired` : `Offer on ${pool?.name ?? "a pool"} expires in ${span(left)}`,
      why: "It stops bidding then.",
      act: (
        <button type="button" className="lp-btn lp-btn-sm" onClick={() => extendOffer(o.id)}>
          Extend 24 h
        </button>
      ),
    });
  }

  for (const d of s.disputes) {
    const l = s.leases.find((x) => x.id === d.leaseId);
    items.push({
      key: `case-${d.id}`,
      tone: "warn",
      word: "Case open",
      what: `${l?.jobId ?? d.leaseId}: ${d.reason.toLowerCase()}`,
      why: (
        <span className="pd-metas">
          <Meta icon="gavel" label="Votes">
            {d.votes} of 3 votes
          </Meta>
          <Meta icon="calendar" label="Decision due">
            {utcDay(d.openedAt + REVIEW_MS)}
          </Meta>
        </span>
      ),
      act: (
        <Link className="lp-btn lp-btn-sm" href="/app/provider/bond#cases">
          View case
        </Link>
      ),
    });
  }

  const free = bondFree(s, now);
  if (s.bondTotal > 0 && free < 100_000) {
    items.push({
      key: "bond",
      tone: "warn",
      word: "Low bond",
      what: `Free bond is ${usdgText(Math.max(0, free))}`,
      why: "Larger bids get excluded.",
      act: (
        <Link className="lp-btn lp-btn-sm" href="/app/provider/bond">
          <Icon name="shield" />
          Add bond
        </Link>
      ),
    });
  }

  return (
    <Section id="pd-attn" title="Needs attention" aside={items.length ? `${items.length} ${items.length === 1 ? "item" : "items"}` : undefined}>
      {claimed && (
        <div className="ap-alert is-good" role="status" style={{ marginBottom: 16 }}>
          <div>
            <strong>Claimed {usdgText(claimed.amount)}.</strong> Transaction <CopyText value={claimed.tx} display={short(claimed.tx, 10, 6)} label="transaction hash" />
          </div>
        </div>
      )}
      {note && (
        <Note icon="checkCircle" status>
          {note}
        </Note>
      )}
      {items.length === 0 ? (
        <p className="pd-calm">All clear. Leases on time, pools ready.</p>
      ) : (
        <ul className="pd-attn">
          {items.map((it) => (
            <li key={it.key}>
              <Word tone={it.tone}>{it.word}</Word>
              <div>
                <p className="pd-attn-what">{it.what}</p>
                <p className="pd-attn-why">{it.why}</p>
              </div>
              <div className="pd-attn-act">{it.act}</div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

// ---------- running work ----------

function Running({ s, now }: { s: ProviderState; now: number }) {
  const running = s.leases.filter((l) => l.awardedAt <= now && leasePhase(s, l, now) === "running").sort((a, b) => a.deadline - b.deadline);
  return (
    <Section id="pd-running" title="Running work">
      {running.length === 0 ? (
        <Empty title="No running work" action={<Link className="ap-link" href="/app/provider/auctions">See open auctions</Link>}>
          Won auctions show here.
        </Empty>
      ) : (
        <div className="ap-table-wrap">
          <table className="ap-table is-stack">
            <thead>
              <tr>
                <th>Job</th>
                <th>Progress</th>
                <th>Deadline</th>
                <th>Status</th>
                <th className="r">Earn up to</th>
              </tr>
            </thead>
            <tbody>
              {running.map((l) => {
                const pool = poolOf(s, l.poolId);
                const risk = atRisk(s, l, now);
                const stalled = pool ? isSilent(pool, now) : false;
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
                    <td data-k="Progress">
                      <Progress done={rowsDone(l, now, pool)} total={l.rows} />
                    </td>
                    <td data-k="Deadline">
                      <Meta icon="clock" label="Deadline">
                        in {span(l.deadline - now)}
                      </Meta>
                      <span className="pd-sub">{utcTime(l.deadline)}</span>
                    </td>
                    <td data-k="Status">
                      <Word tone={stalled || risk ? "warn" : "neutral"}>{stalled ? "Stalled" : risk ? "At risk" : "On track"}</Word>
                      <span className="pd-sub">
                        <Meta icon="cpu" label="Slots">
                          {l.slots}
                        </Meta>
                      </span>
                    </td>
                    <td data-k="Earn up to" className="r">
                      <Usdg micro={usd(leaseMaxCredit(l))} />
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

// ---------- pool health ----------

function HealthTable({ s, now }: { s: ProviderState; now: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const live = s.pools.filter((p) => p.stage === "approved");
  const pool = open ? poolOf(s, open) : undefined;
  return (
    <Section id="pd-health" title="Pool health" aside="Excluded after 45 s silent">
      {live.length === 0 ? (
        <Empty title="No pool is live yet" action={<Link className="ap-link" href="/app/provider/setup">Finish setup</Link>}>
          Pools show here after the benchmark.
        </Empty>
      ) : (
        <div className="ap-table-wrap">
          <table className="ap-table is-stack">
            <thead>
              <tr>
                <th>Pool</th>
                <th>Heartbeat</th>
                <th>Last probe</th>
                <th>Slots in use</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {live.map((p) => {
                const h = poolHealth(p, now);
                const pr = lastProbe(p, now);
                const age = heartbeatAge(p, now);
                return (
                  <tr key={p.id}>
                    <td className="ap-td-main">
                      <div className="ap-cell-main">
                        <span>{p.name}</span>
                        <span className="pd-metas">
                          <Meta icon="server" label="Hardware">
                            {p.hardware}
                          </Meta>
                          <Meta icon="globe" label="Region">
                            {p.region}
                          </Meta>
                        </span>
                      </div>
                    </td>
                    <td data-k="Heartbeat">
                      <Meta icon="pulse" label="Heartbeat">
                        {isSilent(p, now) ? `None for ${span(age)}` : `${span(age)} ago`}
                      </Meta>
                    </td>
                    <td data-k="Last probe">
                      {pr ? (
                        <>
                          <span className="pd-num">
                            {pr.ok ? "Passed" : "Failed"} {ago(pr.at, now)}
                          </span>
                          <span className="pd-sub">{pr.ttftMs ? `${pr.ttftMs} ms` : "No response"}</span>
                        </>
                      ) : (
                        <span className="pd-sub">None yet</span>
                      )}
                    </td>
                    <td data-k="Slots in use">
                      <Progress done={slotsInUse(s, p.id, now)} total={p.slots} label="slots" />
                    </td>
                    <td data-k="Status">
                      <Word tone={h.tone}>{h.word}</Word>
                    </td>
                    <td className="ap-td-act r">
                      <div className="ap-actions is-end">
                        <button type="button" className="lp-btn lp-btn-sm" onClick={() => setOpen(p.id)}>
                          Probes
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Dialog open={!!pool} onClose={() => setOpen(null)} title={pool ? `Probe history, ${pool.name}` : "Probe history"} wide>
        {pool && <ProbeHistory pool={pool} now={now} />}
      </Dialog>
    </Section>
  );
}

function ProbeHistory({ pool, now }: { pool: Pool; now: number }) {
  const list = probes(pool, now, 10);
  return (
    <div className="ap-stack">
      <div className="ap-table-wrap">
        <table className="ap-table is-stack">
          <thead>
            <tr>
              <th>Time</th>
              <th>Kind</th>
              <th>Result</th>
              <th className="r">First output</th>
            </tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={`${p.at}-${p.note}`}>
                <td className="ap-td-main">
                  <span className="pd-num">{utcTime(p.at)}</span>
                  <span className="pd-sub">{ago(p.at, now)}</span>
                </td>
                <td data-k="Kind">{p.note.split(".")[0]}</td>
                <td data-k="Result">
                  <Word tone={p.ok ? "neutral" : "bad"}>{p.ok ? "Passed" : "Failed"}</Word>
                </td>
                <td data-k="First output" className="r">
                  {p.ttftMs ? `${p.ttftMs} ms` : "No response"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- earnings ----------

function Earnings({ s, now }: { s: ProviderState; now: number }) {
  const e = earnings(s, now);
  const payouts = s.moves.filter((m) => m.kind === "payout");
  return (
    <Section id="pd-earn" title="Earnings" aside="Buyer pays the 5% fee">
      <Facts
        items={[
          { k: "Ready to claim", v: <Usdg micro={usd(e.claimable)} /> },
          { k: "In 24 h challenge", v: <Usdg micro={usd(e.challenge)} /> },
          { k: "Held by a case", v: <Usdg micro={usd(e.held)} /> },
          { k: "Paid, 30 days", v: <Usdg micro={usd(e.paid30)} /> },
        ]}
      />
      <h3 className="ap-h3" style={{ margin: "32px 0 12px" }}>
        Payouts
      </h3>
      {payouts.length === 0 ? (
        <p className="ap-note">No payouts yet.</p>
      ) : (
        <div className="ap-table-wrap">
          <table className="ap-table is-stack">
            <thead>
              <tr>
                <th>Date</th>
                <th>Transaction</th>
                <th className="r">Amount</th>
              </tr>
            </thead>
            <tbody>
              {payouts.map((m) => (
                <tr key={m.id}>
                  <td className="ap-td-main">{utcDay(m.at)}</td>
                  <td data-k="Transaction">
                    <CopyText value={m.tx} display={short(m.tx, 10, 6)} label="transaction hash" />
                  </td>
                  <td data-k="Amount" className="r">
                    <Usdg micro={usd(m.amount)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h3 className="ap-h3" style={{ margin: "32px 0 12px" }}>
        Missed jobs
      </h3>
      {s.missed.length === 0 ? (
        <p className="ap-note">No missed jobs.</p>
      ) : (
        <div className="ap-table-wrap">
          <table className="ap-table is-stack">
            <thead>
              <tr>
                <th>Job</th>
                <th>What happened</th>
                <th>Rows paid</th>
                <th>Bond</th>
              </tr>
            </thead>
            <tbody>
              {s.missed.map((m) => (
                <tr key={m.jobId}>
                  <td className="ap-td-main">
                    <div className="ap-cell-main">
                      <span className="ap-id">{m.jobId}</span>
                      <span>
                        {poolOf(s, m.poolId)?.name ?? "Removed pool"}, {utcDay(m.at)}
                      </span>
                    </div>
                  </td>
                  <td data-k="What happened">{m.what}</td>
                  <td data-k="Rows paid">
                    <Meta icon="rows" label="Rows paid">
                      {n(m.rowsDone)} of {n(m.rows)}
                    </Meta>
                  </td>
                  <td data-k="Bond">{m.bond}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

// ---------- side ----------

function SideSummary({ s, now }: { s: ProviderState; now: number }) {
  const live = s.pools.filter((p) => p.stage === "approved");
  const ready = live.filter((p) => poolHealth(p, now).ready).length;
  const slots = live.reduce((a, p) => a + p.slots, 0);
  const used = live.reduce((a, p) => a + slotsInUse(s, p.id, now), 0);
  return (
    <div className="ap-stack">
      <div className="pd-side-art">
        <Still name="provider-rack" />
      </div>
      <Kv
        rows={[
          { k: <Meta icon="server">Pools ready</Meta>, v: `${ready} of ${s.pools.length}` },
          { k: <Meta icon="cpu">Slots used</Meta>, v: `${used} of ${slots}` },
          { k: <Meta icon="shield">Free bond</Meta>, v: <Usdg micro={usd(Math.max(0, bondFree(s, now)))} /> },
          { k: <Meta icon="lock">Locked</Meta>, v: <Usdg micro={usd(bondLocked(s, now))} /> },
          { k: <Meta icon="gavel">Held</Meta>, v: <Usdg micro={usd(bondPending(s))} /> },
          { k: <Meta icon="coins">Payout</Meta>, v: <CopyText value={PROVIDER_ADDRESS} display={short(PROVIDER_ADDRESS)} label="payout address" /> },
        ]}
      />
      <div className="ap-actions">
        <Link className="ap-link pd-link" href="/app/provider/bond">
          Bond
          <Icon name="arrowUpRight" />
        </Link>
      </div>
    </div>
  );
}
