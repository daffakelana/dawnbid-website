"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { Dialog, Empty, Icon, Kv, Meta, PageHead, Section, Usdg } from "@/components/app/ui";
import { parseUsdg, WINDOWS_H, type WindowH } from "@/lib/dawnbid";
import { getModel, WINDOW_FACTOR } from "@/lib/models";
import {
  bondFor,
  creditFor,
  feeFor,
  maxBillFor,
  poolOf,
  rateText,
  saveOffer,
  setOfferPaused,
  span,
  usd,
  utcDay,
  withdrawOffer,
  type Offer,
  type ProviderState,
} from "@/lib/provider";
import { modelName, n, Note, ProviderGate, ProviderNav, useProviderView, usdgText, Word } from "./shared";

const H = 3_600_000;
const D = 24 * H;

// The whitepaper's worked example batch, used to preview any rate.
const EX_INPUT = 2_000_000;
const EX_MAXOUT = 500_000;
const EX_OUT = 100_000;
const EX_BUDGET = 2_000_000;

export function ProviderOffers() {
  const { s, ready } = useProviderView();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const freePools = s.pools.filter((p) => p.stage === "approved" && !s.offers.some((o) => o.poolId === p.id));
  return (
    <>
      <PageHead
        title="Standing offers"
        context="Offers bid in matching auctions until they expire."
        actions={
          ready && freePools.length > 0 ? (
            <button type="button" className="lp-btn lp-btn-primary" onClick={() => setEditing("new")}>
              <Icon name="plus" />
              New offer
            </button>
          ) : undefined
        }
      />
      <ProviderNav />
      <ProviderGate what="offers">
        <Body editing={editing} setEditing={setEditing} />
      </ProviderGate>
    </>
  );
}

function Body({ editing, setEditing }: { editing: string | "new" | null; setEditing: (v: string | "new" | null) => void }) {
  const { s, now } = useProviderView();
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const [saved, setSaved] = useState<Offer | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const w = withdrawing ? s.offers.find((o) => o.id === withdrawing) : undefined;
  const wPool = w ? poolOf(s, w.poolId) : undefined;

  useEffect(() => {
    if (!editing) return;
    const el = editorRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.querySelector<HTMLElement>("input, select")?.focus({ preventScroll: true });
  }, [editing]);

  const approved = s.pools.filter((p) => p.stage === "approved");

  return (
    <>
      {saved && (
        <div className="ap-alert is-good" role="status" style={{ marginBottom: 24 }}>
          <div style={{ flex: 1 }}>
            <strong>Revision {saved.revision} saved.</strong> Held awards keep their rates.
          </div>
          <button type="button" className="lp-btn lp-btn-sm" onClick={() => setSaved(null)}>
            Dismiss
          </button>
        </div>
      )}
      <Section id="pd-offers" title="Your offers" aside="USDG per 1M tokens, in / out">
        {s.offers.length === 0 ? (
          approved.length ? (
            <Empty
              art="coins-paid"
              title="No standing offers"
              action={
                <button type="button" className="lp-btn lp-btn-primary" onClick={() => setEditing("new")}>
                  New offer
                </button>
              }
            >
              An offer bids for you while you are away.
            </Empty>
          ) : (
            <Empty
              title="No pool can take an offer yet"
              action={
                <Link className="lp-btn lp-btn-primary" href="/app/provider/setup">
                  Finish setup
                </Link>
              }
            >
              A pool must pass its benchmark first.
            </Empty>
          )
        ) : (
          <div className="ap-table-wrap">
            <table className="ap-table is-stack">
              <thead>
                <tr>
                  <th>Pool</th>
                  <th className="r">Rates</th>
                  <th>Takes</th>
                  <th>Expires</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {s.offers.map((o) => {
                  const pool = poolOf(s, o.poolId);
                  const expired = o.expiresAt <= now;
                  const soon = !expired && o.expiresAt - now < 2 * H;
                  return (
                    <tr key={o.id}>
                      <td className="ap-td-main">
                        <div className="ap-cell-main">
                          <span>{pool?.name ?? "Removed pool"}</span>
                          <span>
                            {pool ? modelName(pool.modelId) : ""}, rev {o.revision}
                          </span>
                        </div>
                      </td>
                      <td data-k="Rates" className="r">
                        <span className="pd-num">
                          {rateText(o.rateIn)} / {rateText(o.rateOut)}
                        </span>
                        <span className="pd-sub" title="Max bill on the example batch">
                          Max {(maxBillFor(EX_INPUT, EX_MAXOUT, o.rateIn, o.rateOut) / 1e6).toFixed(3)}
                        </span>
                      </td>
                      <td data-k="Takes">
                        <span>
                          {o.tiers.map((t) => `${t} h`).join(", ")}
                        </span>
                        <span className="pd-metas">
                          <Meta icon="clock" label="Hours, UTC">
                            {String(o.fromH).padStart(2, "0")}-{String(o.toH).padStart(2, "0")}
                          </Meta>
                          <Meta icon="rows" label="Minimum rows">
                            {n(o.minRows)}+
                          </Meta>
                          <Meta icon="cpu" label="Slots">
                            {o.slots}
                          </Meta>
                        </span>
                      </td>
                      <td data-k="Expires">
                        <Meta icon="calendar" label="Expires">
                          {expired ? `${span(now - o.expiresAt)} ago` : `in ${span(o.expiresAt - now)}`}
                        </Meta>
                        <span className="pd-sub">{utcDay(o.expiresAt)}</span>
                      </td>
                      <td data-k="Status">
                        <Word tone={expired ? "bad" : soon ? "warn" : o.paused ? "quiet" : "neutral"}>
                          {expired ? "Expired" : o.paused ? "Paused" : soon ? "Expiring" : "Active"}
                        </Word>
                      </td>
                      <td className="ap-td-act r">
                        <div className="ap-actions is-end pd-row-acts">
                          <button type="button" className="lp-btn lp-btn-sm" onClick={() => setEditing(o.id)}>
                            <Icon name="edit" />
                            Edit
                          </button>
                          <button type="button" className="lp-btn lp-btn-sm" onClick={() => setOfferPaused(o.id, !o.paused)}>
                            <Icon name={o.paused ? "play" : "pause"} />
                            {o.paused ? "Resume" : "Pause"}
                          </button>
                          <button type="button" className="lp-btn lp-btn-sm lp-btn-danger" onClick={() => setWithdrawing(o.id)}>
                            Withdraw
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
      </Section>

      {editing && (
        <div ref={editorRef} style={{ scrollMarginTop: 80 }}>
          <Section
            id="pd-edit"
            title={editing === "new" ? "New offer" : "Edit offer"}
            dim={editing === "new" ? undefined : `${poolOf(s, s.offers.find((o) => o.id === editing)?.poolId ?? "")?.name ?? ""}`}
          >
            <OfferEditor
              key={editing}
              s={s}
              now={now}
              offerId={editing === "new" ? null : editing}
              onDone={(o) => {
                setSaved(o);
                setEditing(null);
              }}
              onCancel={() => setEditing(null)}
            />
          </Section>
        </div>
      )}

      <Dialog open={!!w} onClose={() => setWithdrawing(null)} title="Withdraw this offer?">
        <div className="ap-stack">
          <p className="ap-p">
            {wPool?.name ?? "This pool"} stops bidding. Held awards are not affected.
          </p>
          <div className="ap-actions is-end">
            <button type="button" className="lp-btn" onClick={() => setWithdrawing(null)}>
              Keep it
            </button>
            <button
              type="button"
              className="lp-btn lp-btn-danger"
              onClick={() => {
                if (w) withdrawOffer(w.id);
                setWithdrawing(null);
              }}
            >
              Withdraw offer
            </button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

const EXPIRY = [
  { id: "keep", label: "Keep", ms: 0 },
  { id: "1d", label: "24 h", ms: D },
  { id: "3d", label: "3 days", ms: 3 * D },
  { id: "7d", label: "7 days", ms: 7 * D },
];

const HOURS = Array.from({ length: 25 }, (_, i) => i);
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** Rates and terms on the left, what they mean in money on the right. */
export function OfferEditor({
  s,
  now,
  offerId,
  poolId: fixedPool,
  onDone,
  onCancel,
}: {
  s: ProviderState;
  now: number;
  offerId: string | null;
  poolId?: string;
  onDone: (o: Offer) => void;
  onCancel?: () => void;
}) {
  const uid = useId();
  const prev = offerId ? s.offers.find((o) => o.id === offerId) : undefined;
  const choices = s.pools.filter((p) => p.stage === "approved" && (p.id === prev?.poolId || !s.offers.some((o) => o.poolId === p.id)));
  const [poolId, setPoolId] = useState(prev?.poolId ?? fixedPool ?? choices[0]?.id ?? "");
  const pool = poolOf(s, poolId);
  const model = pool ? getModel(pool.modelId) : undefined;
  const [rin, setRin] = useState(rateText(prev?.rateIn ?? model?.rateIn ?? 500_000));
  const [rout, setRout] = useState(rateText(prev?.rateOut ?? model?.rateOut ?? 1_000_000));
  const [fromH, setFromH] = useState(prev?.fromH ?? 0);
  const [toH, setToH] = useState(prev?.toH ?? 24);
  const [minRows, setMinRows] = useState(String(prev?.minRows ?? 100));
  const [tiers, setTiers] = useState<WindowH[]>(prev?.tiers ?? [6, 12, 24]);
  const [slots, setSlots] = useState(String(prev?.slots ?? Math.max(1, Math.floor((pool?.slots ?? 4) / 2))));
  const [expiry, setExpiry] = useState(prev ? "keep" : "3d");
  const [tried, setTried] = useState(false);

  const pin = parseUsdg(rin);
  const pout = parseUsdg(rout);
  const rateIn = pin !== null && pin > BigInt(0) ? Number(pin) : 0;
  const rateOut = pout !== null && pout > BigInt(0) ? Number(pout) : 0;
  const minN = /^\d+$/.test(minRows.trim()) ? Number(minRows) : NaN;
  const slotN = /^\d+$/.test(slots.trim()) ? Number(slots) : NaN;
  const errs = {
    pool: pool ? null : "Pick a pool.",
    rin: rateIn ? null : "Above zero, up to 6 decimals.",
    rout: rateOut ? null : "Above zero, up to 6 decimals.",
    hours: fromH < toH ? null : "End after the start.",
    minRows: minN >= 1 && minN <= 100_000 ? null : "Whole number, 1 to 100,000.",
    tiers: tiers.length ? null : "Pick at least one.",
    slots: slotN >= 1 && slotN <= (pool?.slots ?? 0) ? null : `Whole number, 1 to ${pool?.slots ?? 1}.`,
  };
  const valid = Object.values(errs).every((e) => e === null);
  const show = (k: keyof typeof errs) => (tried || k === "rin" || k === "rout" || k === "hours" ? errs[k] : null);

  const maxBill = maxBillFor(EX_INPUT, EX_MAXOUT, rateIn, rateOut);
  const credit = creditFor(EX_INPUT, EX_OUT, rateIn, rateOut);
  const creditMax = creditFor(EX_INPUT, EX_MAXOUT, rateIn, rateOut);
  const market = model ? maxBillFor(EX_INPUT, EX_MAXOUT, model.rateIn * WINDOW_FACTOR[6], model.rateOut * WINDOW_FACTOR[6]) : null;
  const diff = market ? Math.round(((maxBill - market) / market) * 100) : 0;

  if (choices.length === 0 && !prev) {
    return (
      <Empty title="Every pool already has an offer">
        Edit one above, or{" "}
        <Link className="ap-link" href="/app/provider/setup">
          add a pool
        </Link>
        .
      </Empty>
    );
  }

  return (
    <div className="pd-fx">
      <form
        className="ap-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (!valid || !pool) return;
          const ex = EXPIRY.find((x) => x.id === expiry)!;
          const expiresAt = ex.ms ? now + ex.ms : (prev?.expiresAt ?? now + 3 * D);
          onDone(
            saveOffer(prev?.id ?? null, {
              poolId: pool.id,
              rateIn,
              rateOut,
              fromH,
              toH,
              minRows: minN,
              tiers: [...tiers].sort((a, b) => a - b),
              slots: slotN,
              expiresAt,
            }),
          );
        }}
      >
        <div className="field">
          <label htmlFor={`${uid}-pool`}>Pool</label>
          <select
            id={`${uid}-pool`}
            className="input pd-select"
            value={poolId}
            disabled={!!prev || !!fixedPool}
            onChange={(e) => setPoolId(e.target.value)}
          >
            {(prev || fixedPool ? s.pools.filter((p) => p.id === poolId) : choices).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}, {modelName(p.modelId)}
              </option>
            ))}
          </select>
          {show("pool") && <span className="field-error">{errs.pool}</span>}
        </div>
        <div className="pd-grid">
          <div className="field">
            <label htmlFor={`${uid}-in`}>Input rate</label>
            <div className="ap-input-unit">
              <input id={`${uid}-in`} className="input" inputMode="decimal" value={rin} onChange={(e) => setRin(e.target.value)} aria-invalid={!!errs.rin} />
              <span className="unit">per 1M</span>
            </div>
            <span className={show("rin") ? "field-error" : "help"}>{show("rin") ?? "USDG"}</span>
          </div>
          <div className="field">
            <label htmlFor={`${uid}-out`}>Output rate</label>
            <div className="ap-input-unit">
              <input id={`${uid}-out`} className="input" inputMode="decimal" value={rout} onChange={(e) => setRout(e.target.value)} aria-invalid={!!errs.rout} />
              <span className="unit">per 1M</span>
            </div>
            <span className={show("rout") ? "field-error" : "help"}>{show("rout") ?? "USDG"}</span>
          </div>
        </div>
        <fieldset className="ap-fieldset">
          <legend>Usable hours, UTC</legend>
          <div className="pd-two-inputs">
            <select aria-label="From" className="input pd-select" value={fromH} onChange={(e) => setFromH(Number(e.target.value))}>
              {HOURS.slice(0, 24).map((h) => (
                <option key={h} value={h}>
                  {hh(h)}
                </option>
              ))}
            </select>
            <span>to</span>
            <select aria-label="To" className="input pd-select" value={toH} onChange={(e) => setToH(Number(e.target.value))}>
              {HOURS.slice(1).map((h) => (
                <option key={h} value={h}>
                  {hh(h)}
                </option>
              ))}
            </select>
          </div>
          {show("hours") && <span className="field-error">{errs.hours}</span>}
        </fieldset>
        <fieldset className="ap-fieldset">
          <legend>Delivery windows</legend>
          <div className="pd-toggles" role="group" aria-label="Delivery windows">
            {WINDOWS_H.map((w) => {
              const on = tiers.includes(w);
              return (
                <button
                  key={w}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => setTiers(on ? tiers.filter((t) => t !== w) : [...tiers, w])}
                >
                  {w} h
                </button>
              );
            })}
          </div>
          {show("tiers") && <span className="field-error">{errs.tiers}</span>}
        </fieldset>
        <div className="pd-grid">
          <div className="field">
            <label htmlFor={`${uid}-min`}>Minimum rows</label>
            <input id={`${uid}-min`} className="input" inputMode="numeric" value={minRows} onChange={(e) => setMinRows(e.target.value)} aria-invalid={!!show("minRows")} />
            {show("minRows") && <span className="field-error">{errs.minRows}</span>}
          </div>
          <div className="field">
            <label htmlFor={`${uid}-slots`}>Slots offered</label>
            <input id={`${uid}-slots`} className="input" inputMode="numeric" value={slots} onChange={(e) => setSlots(e.target.value)} aria-invalid={!!show("slots")} />
            {show("slots") ? <span className="field-error">{errs.slots}</span> : <span className="help">{pool ? `Max ${pool.slots}` : "Pick a pool first"}</span>}
          </div>
        </div>
        <fieldset className="ap-fieldset">
          <legend>Expires in</legend>
          <div className="seg" role="radiogroup" aria-label="Expires in">
            {EXPIRY.filter((x) => x.id !== "keep" || prev).map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={expiry === x.id} onClick={() => setExpiry(x.id)}>
                {x.id === "keep" && prev ? `Keep, ${span(Math.max(0, prev.expiresAt - now))}` : x.label}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="ap-actions">
          <button type="submit" className="lp-btn lp-btn-primary">
            {prev ? `Save revision ${prev.revision + 1}` : "Publish offer"}
          </button>
          {onCancel && (
            <button type="button" className="lp-btn" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
        {tried && !valid && <p className="field-error">Fix the marked fields.</p>}
      </form>

      <div className="pd-effect" aria-live="polite">
        <p className="pd-effect-head pd-metas">
          <span>Example batch</span>
          <Meta icon="file" label="Input">
            2M in
          </Meta>
          <Meta icon="rows" label="Max output">
            500k max out
          </Meta>
          <Meta icon="check" label="Output used">
            100k used
          </Meta>
        </p>
        <div>
          <p className="ap-label">Max bill, with fee</p>
          <p className="ap-big">
            <Usdg micro={usd(maxBill)} />
          </p>
          <span className="ap-meter" aria-hidden="true" style={{ display: "block", marginTop: 8 }}>
            <span style={{ width: "100%", "--v": Math.min(1, maxBill / EX_BUDGET) } as CSSProperties} />
          </span>
          <p className="ap-note" style={{ marginTop: 6 }}>
            {maxBill > EX_BUDGET ? `Over the ${usdgText(EX_BUDGET)} budget` : `Fits the ${usdgText(EX_BUDGET)} budget`}
          </p>
        </div>
        <Kv
          rows={[
            { k: <Meta icon="coins">Earn at 100k</Meta>, v: <Usdg micro={usd(credit)} /> },
            { k: <Meta icon="coins">Full output</Meta>, v: <Usdg micro={usd(creditMax)} /> },
            { k: <Meta icon="receipt">Buyer fee, 5%</Meta>, v: <Usdg micro={usd(feeFor(credit))} /> },
            { k: <Meta icon="shield">Bond, 10%</Meta>, v: <Usdg micro={usd(bondFor(maxBill))} /> },
          ]}
        />
        {market !== null && model && (
          <p className="ap-note">
            {diff === 0
              ? "Same as the recent 6 h rate."
              : `${Math.abs(diff)}% ${diff < 0 ? "below" : "above"} the recent 6 h rate.`}
          </p>
        )}
      </div>
    </div>
  );
}
