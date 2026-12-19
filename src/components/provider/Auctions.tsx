"use client";

import Link from "next/link";
import { useId, useState, type CSSProperties } from "react";
import { CopyText, Dialog, Empty, Icon, Kv, Meta, PageHead, Section, Usdg } from "@/components/app/ui";
import { parseUsdg } from "@/lib/dawnbid";
import { getModel, WINDOW_FACTOR } from "@/lib/models";
import { short } from "@/lib/store";
import {
  assess,
  AUCTION_EVERY_MS,
  AUCTION_MS,
  auctionById,
  clock,
  creditFor,
  ISSUE_WORD,
  latestBid,
  modelPools,
  openAuctions,
  planFor,
  poolOf,
  rateText,
  RECENT_MS,
  sendBid,
  span,
  usd,
  utcTime,
  withdrawBid,
  type Ack,
  type Auction,
  type ProviderState,
  type Result,
} from "@/lib/provider";
import { modelName, n, Note, ProviderGate, ProviderNav, tokens, useProviderView, usdgText, Word } from "./shared";

export function ProviderAuctions() {
  return (
    <>
      <PageHead
        title="Auctions"
        context="2-minute sealed bids. Other bids stay hidden."
        actions={
          <Link className="lp-btn" href="/app/provider/offers">
            <Icon name="edit" />
            Standing offers
          </Link>
        }
      />
      <ProviderNav />
      <ProviderGate what="auctions">
        <Body />
      </ProviderGate>
    </>
  );
}

function Body() {
  const { s, now } = useProviderView();
  const [openId, setOpenId] = useState<string | null>(null);
  const auction = openId ? auctionById(openId) : null;
  return (
    <div className="ap-cols">
      <div>
        <OpenList s={s} now={now} onBid={setOpenId} />
        <Closed s={s} now={now} />
      </div>
      <aside className="ap-side">
        <Rules s={s} now={now} />
      </aside>
      <Dialog open={!!auction} onClose={() => setOpenId(null)} title={auction ? `Bid on ${auction.id}` : "Bid"} wide>
        {auction && <BidForm a={auction} s={s} now={now} />}
      </Dialog>
    </div>
  );
}

function limits(a: Auction) {
  const where = a.regions ? `${a.regions.join(", ")} only` : "Any region";
  return `${where}, ${a.allowReplacement ? "replacement ok" : "no replacement"}`;
}

function Workload({ a }: { a: Auction }) {
  return (
    <span className="pd-metas">
      <Meta icon="rows" label="Rows">
        {n(a.rows)}
      </Meta>
      <Meta icon="file" label="Tokens">
        {tokens(a.inputTokens)} in, {tokens(a.maxOutput)} out
      </Meta>
      <Meta icon="globe" label="Regions">
        {a.regions ? a.regions.join(", ") : "Any"}
      </Meta>
      {!a.allowReplacement && (
        <Meta icon="lock" label="Replacement">
          No replacement
        </Meta>
      )}
    </span>
  );
}

function MyBid({ s, a, now }: { s: ProviderState; a: Auction; now: number }) {
  const plan = planFor(s, a, now);
  if (!plan) {
    return modelPools(s, a.modelId).length ? (
      <Word tone="quiet">Not bidding</Word>
    ) : (
      <>
        <Word tone="quiet">No pool</Word>
        <span className="pd-sub">Model not served</span>
      </>
    );
  }
  if (plan.source === "withdrawn") return <Word tone="quiet">Withdrawn</Word>;
  const v = assess(s, a, plan, plan.pool, plan.offer, now);
  return (
    <>
      <Word tone={v.canWin ? "neutral" : "warn"}>{plan.source === "manual" ? "Manual bid" : "Standing offer"}</Word>
      <span className="pd-sub">{v.canWin ? `${(v.maxBill / 1e6).toFixed(6)} max bill` : ISSUE_WORD[v.issues[0].code] ?? v.issues[0].code}</span>
    </>
  );
}

function OpenList({ s, now, onBid }: { s: ProviderState; now: number; onBid: (id: string) => void }) {
  const list = openAuctions(now);
  const next = (Math.floor(now / AUCTION_EVERY_MS) + 1) * AUCTION_EVERY_MS - now;
  return (
    <Section id="pd-open" title="Open auctions" aside={<Meta icon="clock" label="Next opens in">{`Next in ${span(next)}`}</Meta>}>
      {list.length === 0 ? (
        <Empty title="No auction is open">Next one in {span(next)}.</Empty>
      ) : (
        <div className="ap-table-wrap">
          <table className="ap-table is-stack">
            <thead>
              <tr>
                <th>Workload</th>
                <th>Closes in</th>
                <th>Window</th>
                <th className="r">Budget</th>
                <th>Your bid</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const left = a.closesAt - now;
                return (
                  <tr key={a.id}>
                    <td className="ap-td-main">
                      <div className="ap-cell-main">
                        <span>{modelName(a.modelId)}</span>
                        <Workload a={a} />
                      </div>
                    </td>
                    <td data-k="Closes in">
                      <span className="pd-clock">{clock(left)}</span>
                      <span className="ap-meter" aria-hidden="true" style={{ display: "block", width: 72, marginTop: 6 }}>
                        <span style={{ width: "100%", "--v": left / AUCTION_MS } as CSSProperties} />
                      </span>
                    </td>
                    <td data-k="Window">{a.windowH} h</td>
                    <td data-k="Budget" className="r">
                      <Usdg micro={usd(a.budget)} />
                    </td>
                    <td data-k="Your bid">
                      <MyBid s={s} a={a} now={now} />
                    </td>
                    <td className="ap-td-act r">
                      <button type="button" className="lp-btn lp-btn-sm" onClick={() => onBid(a.id)}>
                        <Icon name="gavel" />
                        Bid
                      </button>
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

const OUTCOME: Record<Result["outcome"], { word: string; tone: "win" | "neutral" | "warn" | "quiet" }> = {
  won: { word: "Won", tone: "win" },
  lost: { word: "Lost", tone: "neutral" },
  excluded: { word: "Excluded", tone: "warn" },
  withdrawn: { word: "Withdrawn", tone: "quiet" },
};

function Closed({ s, now }: { s: ProviderState; now: number }) {
  const list = s.results.filter((r) => r.at > now - RECENT_MS && r.at <= now);
  return (
    <Section id="pd-closed" title="Closed" dim="last 10 minutes">
      {list.length === 0 ? (
        <Empty title="No results yet">Your auctions show here at close.</Empty>
      ) : (
        <div className="ap-table-wrap">
          <table className="ap-table is-stack">
            <thead>
              <tr>
                <th>Auction</th>
                <th>Result</th>
                <th className="r">Your max bill</th>
                <th className="r">Winner</th>
                <th>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const a = auctionById(r.auctionId);
                const o = OUTCOME[r.outcome];
                return (
                  <tr key={r.auctionId} className={r.outcome === "won" ? "is-win" : undefined}>
                    <td className="ap-td-main">
                      <div className="ap-cell-main">
                        <span className="ap-id">{r.auctionId}</span>
                        <span>
                          {a ? modelName(a.modelId) : ""}, {utcTime(r.at)}
                        </span>
                      </div>
                    </td>
                    <td data-k="Result">
                      <Word tone={o.tone}>{o.word}</Word>
                      {r.reason && <span className="pd-sub">{r.reason}</span>}
                    </td>
                    <td data-k="Your max bill" className="r">
                      {r.mine === null ? <span className="pd-sub">None</span> : <Usdg micro={usd(r.mine)} />}
                    </td>
                    <td data-k="Winner" className="r">
                      {r.winning === null ? <span className="pd-sub">No award</span> : <Usdg micro={usd(r.winning)} />}
                      <span className="pd-sub">
                        {r.qualified} {r.qualified === 1 ? "bid" : "bids"} qualified
                      </span>
                    </td>
                    <td data-k="Receipt">
                      {r.receipt ? <CopyText value={r.receipt} display={short(r.receipt, 8, 4)} label="inclusion receipt" /> : null}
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

function Rules({ s, now }: { s: ProviderState; now: number }) {
  return (
    <div className="ap-stack">
      <div className="ap-box ap-stack-sm">
        <h3 className="ap-h3 pd-h-icon">
          <Icon name="gavel" />
          Who wins
        </h3>
        <ol className="pd-rank" aria-label="Ranking, then tie breaks">
          <li>Lowest max bill</li>
          <li>Earliest delivery</li>
          <li>Earliest receipt</li>
        </ol>
      </div>
      <div className="ap-stack-sm">
        <h3 className="ap-h3">Your offers</h3>
        {s.offers.length === 0 ? (
          <p className="ap-note">
            None. <Link className="ap-link" href="/app/provider/offers">Publish one</Link>
          </p>
        ) : (
          <Kv
            rows={s.offers.map((o) => {
              const pool = poolOf(s, o.poolId);
              const state = o.paused ? "paused" : o.expiresAt <= now ? "expired" : `ends in ${span(o.expiresAt - now)}`;
              return {
                k: pool ? `${pool.name}, ${modelName(pool.modelId)}` : "Removed pool",
                v: (
                  <span className="pd-num">
                    {rateText(o.rateIn)} / {rateText(o.rateOut)}
                    <span className="pd-sub">{state}</span>
                  </span>
                ),
              };
            })}
          />
        )}
        <p className="ap-note">USDG per 1M tokens, in / out.</p>
      </div>
    </div>
  );
}

// ---------- bid form ----------

function BidForm({ a, s, now }: { a: Auction; s: ProviderState; now: number }) {
  const uid = useId();
  const model = getModel(a.modelId);
  const pools = modelPools(s, a.modelId);
  const prev = latestBid(s, a.id);
  const plan = planFor(s, a, now);
  const market = model ? { rateIn: model.rateIn * WINDOW_FACTOR[a.windowH], rateOut: model.rateOut * WINDOW_FACTOR[a.windowH] } : null;
  const start = prev?.kind === "bid" ? prev : plan && plan.source === "offer" ? plan : market;
  const [poolId, setPoolId] = useState(pools[0]?.id ?? "");
  const [rin, setRin] = useState(start ? rateText(Math.round(start.rateIn)) : "");
  const [rout, setRout] = useState(start ? rateText(Math.round(start.rateOut)) : "");
  const [ack, setAck] = useState<Ack | null>(null);

  const pin = parseUsdg(rin);
  const pout = parseUsdg(rout);
  const inErr = pin === null || pin <= BigInt(0) ? "Above zero, up to 6 decimals." : null;
  const outErr = pout === null || pout <= BigInt(0) ? "Above zero, up to 6 decimals." : null;
  const rates = { rateIn: pin && !inErr ? Number(pin) : 0, rateOut: pout && !outErr ? Number(pout) : 0 };
  const pool = poolOf(s, poolId) ?? null;
  const v = assess(s, a, rates, pool, null, now);
  const left = a.closesAt - now;
  const closed = left <= 0;
  const overBudget = v.maxBill > a.budget;
  const valid = !inErr && !outErr;

  return (
    <div className="ap-stack">
      <div className="ap-ink">
        <div className="ap-ink-head">
          <span>{closed ? "Bids closed" : `Closes in ${clock(left)}`}</span>
          <span>Award by {utcTime(a.awardBy)}</span>
        </div>
        <div className="ap-ink-body">
          <pre>
            {`${modelName(a.modelId)}, ${model?.revision ?? ""}
${n(a.rows)} rows, ${n(a.inputTokens)} input tokens, max_tokens ${a.maxTokens}
${a.windowH} h window, budget ${(a.budget / 1e6).toFixed(6)} USDG
${limits(a)}`}
          </pre>
        </div>
      </div>

      <div className="pd-fx">
        <form
          className="ap-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid || !pool || overBudget) return;
            setAck(sendBid(a, pool.id, rates.rateIn, rates.rateOut));
          }}
        >
          {pools.length === 0 ? (
            <div className="ap-alert is-warn">
              <div>
                <strong>No pool serves {modelName(a.modelId)}.</strong>{" "}
                <Link className="ap-link" href="/app/provider/setup">
                  Add one
                </Link>
              </div>
            </div>
          ) : (
            <div className="field">
              <label htmlFor={`${uid}-pool`}>Pool</label>
              <select id={`${uid}-pool`} className="input pd-select" value={poolId} onChange={(e) => setPoolId(e.target.value)}>
                {pools.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}, {p.region}, {p.slots} slots
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="pd-grid">
            <div className="field">
              <label htmlFor={`${uid}-in`}>Input rate</label>
              <div className="ap-input-unit">
                <input
                  id={`${uid}-in`}
                  className="input"
                  inputMode="decimal"
                  value={rin}
                  onChange={(e) => setRin(e.target.value)}
                  aria-invalid={!!inErr}
                  aria-describedby={`${uid}-in-h`}
                />
                <span className="unit">per 1M</span>
              </div>
              <span id={`${uid}-in-h`} className={inErr ? "field-error" : "help"}>
                {inErr ?? "USDG"}
              </span>
            </div>
            <div className="field">
              <label htmlFor={`${uid}-out`}>Output rate</label>
              <div className="ap-input-unit">
                <input
                  id={`${uid}-out`}
                  className="input"
                  inputMode="decimal"
                  value={rout}
                  onChange={(e) => setRout(e.target.value)}
                  aria-invalid={!!outErr}
                  aria-describedby={`${uid}-out-h`}
                />
                <span className="unit">per 1M</span>
              </div>
              <span id={`${uid}-out-h`} className={outErr ? "field-error" : "help"}>
                {outErr ?? "USDG"}
              </span>
            </div>
          </div>
          {market && (
            <Note>
              Recent {a.windowH} h rate: {rateText(Math.round(market.rateIn))} / {rateText(Math.round(market.rateOut))}
            </Note>
          )}
          <div className="ap-actions">
            <button type="submit" className="lp-btn lp-btn-primary" disabled={!valid || !pool || overBudget}>
              {prev ? "Sign revision" : "Sign and bid"}
            </button>
            <button type="button" className="lp-btn" onClick={() => setAck(withdrawBid(a))} disabled={prev?.kind === "withdraw"}>
              Withdraw
            </button>
          </div>
          {overBudget && valid && <p className="field-error">Over budget. Lower a rate.</p>}
          {ack && <AckView ack={ack} />}
        </form>

        <div className="pd-effect" aria-live="polite">
          <p className="pd-effect-head">If you win</p>
          <div>
            <p className="ap-label">Max bill, with fee</p>
            <p className="ap-big">
              <Usdg micro={usd(v.maxBill)} />
            </p>
            <span className="ap-meter" aria-hidden="true" style={{ display: "block", marginTop: 8 }}>
              <span style={{ width: "100%", "--v": Math.min(1, v.maxBill / a.budget) } as CSSProperties} />
            </span>
            <p className="ap-note" style={{ marginTop: 6 }}>
              {overBudget ? `Over the ${usdgText(a.budget)} budget` : `${Math.round((v.maxBill / a.budget) * 100)}% of budget`}
            </p>
          </div>
          <Kv
            rows={[
              { k: <Meta icon="coins">Full output</Meta>, v: <Usdg micro={usd(v.creditMax)} /> },
              {
                k: <Meta icon="coins">20% output</Meta>,
                v: <Usdg micro={usd(creditFor(a.inputTokens, Math.round(a.maxOutput * 0.2), rates.rateIn, rates.rateOut))} />,
              },
              { k: <Meta icon="shield">Bond</Meta>, v: <Usdg micro={usd(v.bond)} /> },
              { k: <Meta icon="unlock">Free bond</Meta>, v: <Usdg micro={usd(Math.max(0, v.free))} /> },
              { k: <Meta icon="clock">Delivery</Meta>, v: v.deliveryMin === null ? "No pool" : `${span(v.deliveryMin * 60_000)} of ${a.windowH} h` },
            ]}
          />
          {v.issues.length === 0 ? (
            <Word>Eligible now</Word>
          ) : (
            <div className="ap-stack-sm">
              <Word tone="warn">Excluded at close</Word>
              <ul className="pd-verdict">
                {v.issues.map((i) => (
                  <li key={i.code}>
                    {i.text} <code>{i.code}</code>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AckView({ ack }: { ack: Ack }) {
  if (!ack.ok) {
    return (
      <div className="ap-alert is-bad" role="alert">
        <div>
          <strong>Rejected.</strong> {ack.text} <span className="ap-id">{ack.code}</span>
        </div>
      </div>
    );
  }
  return (
    <div className="ap-ink" role="status">
      <div className="ap-ink-head">
        <span className="ap-good">{ack.kind === "withdraw" ? "Withdrawal received" : `Revision ${ack.revision} received`}</span>
        <span className="pd-ink-meta">
          <Icon name="lock" size={14} />
          Sealed until close
        </span>
      </div>
      <div className="ap-ink-body">
        <dl className="pd-receipt ap-id">
          <div>
            <dt>Sequence</dt>
            <dd>{ack.seq}</dd>
          </div>
          <div>
            <dt>Digest</dt>
            <dd>{short(ack.digest, 14, 8)}</dd>
          </div>
          <div>
            <dt>Server receipt</dt>
            <dd>{utcTime(ack.at)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
