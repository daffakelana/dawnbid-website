"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getModel } from "@/lib/models";
import { providerHref } from "@/lib/providerRecord";
import {
  bondFor,
  CHAIN_ID,
  CHAIN_NAME,
  createJob,
  estimateFor,
  instantQuote,
  formatMicro,
  openHolds,
  OPEN_HOLD_LIMIT,
  parseMicro,
  short,
  useAppState,
} from "@/lib/store";
import { clock, QUOTE_MS, useQuote } from "./Compare";
import { draftProblems, K, rowWord } from "./NewBatch";
import { CopyText, Dialog, Empty, FlowSteps, Icon, Kv, Loading, PageHead, Usdg, useNow } from "./ui";
import { SignInDialog } from "./Wallet";

const GAS_ESTIMATE = "0.000041";

export function Confirm() {
  const s = useAppState();
  const router = useRouter();
  const now = useNow(1000);
  const [ack, setAck] = useState(false);
  const [signing, setSigning] = useState(false);
  const [funding, setFunding] = useState<"idle" | "sign" | "pending">("idle");
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const d = s.draft;
  const { quote, ready, renew } = useQuote(d, false);

  if (!s.hydrated) return <Loading what="your draft" />;
  // The draft is cleared once the job exists, so show this while the job page loads.
  if (opening) return <Loading what="your job" />;
  const problems = draftProblems(d, s.usdg);

  if (problems.length || !d.batch) {
    return (
      <div className="ap-page">
        <PageHead title="Confirm and fund" actions={<FlowSteps current={2} reachable={0} />} />
        <div className="ap-sec">
          <Empty
            title="Your batch is not ready"
            art="coins-fund"
            action={
              <Link href="/app/new" className="lp-btn lp-btn-primary">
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
  // Booking now locks the quoted maximum; an auction locks the whole budget until award (§5).
  const bookNow = d.mode === "now";
  const inst = bookNow ? instantQuote(d) : null;
  const offer = inst?.offer ?? null;
  const hold = offer ? offer.maxBill : budget;
  const provHref = offer ? providerHref(offer.provider) : null;
  const holdsAfter = openHolds(s) + hold;
  const overHolds = holdsAfter > OPEN_HOLD_LIMIT;
  const left = quote ? Math.min(QUOTE_MS, quote.at + QUOTE_MS - now) : 0;
  const expired = ready && now > 0 && (!quote || left <= 0);
  const supported = m.windows.includes(d.windowH);
  const policy = s.policies.find(
    (p) =>
      !p.revoked &&
      p.expiresAt > now &&
      (p.models.length === 0 || p.models.includes(d.model)) &&
      BigInt(p.perJob) >= hold,
  );

  function start() {
    setError(null);
    if (expired) {
      setError("Quote expired. Refresh it first.");
      return;
    }
    if (!ack) {
      setError("Tick the box to go on.");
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
      <PageHead title="Confirm and fund" actions={<FlowSteps current={2} reachable={2} />} />

      <div className="ap-sec nb-body">
        <div className="ap-cols">
          <div className="nb-main">
            <section className="nb-block" aria-labelledby="cf-job">
              <div className="ap-sec-head">
                <h2 id="cf-job" className="ap-h2">
                  The job
                </h2>
                <div className="ap-sec-aside">
                  <Link href="/app/new" className="ap-link nb-ilink">
                    <Icon name="edit" />
                    Edit
                  </Link>
                </div>
              </div>
              <Kv
                className="cf-kv"
                rows={[
                  {
                    k: <K icon="file">File</K>,
                    v: (
                      <span className="cf-two">
                        <span>{d.batch.fileName}</span>
                        <span className="dim num">{rowWord(d.batch.rows)}</span>
                      </span>
                    ),
                  },
                  { k: <K icon="cpu">Model</K>, v: m.name },
                  {
                    k: <K icon={bookNow ? "play" : "gavel"}>Booking</K>,
                    v: bookNow ? (
                      offer ? (
                        <span>
                          Book now,{" "}
                          {provHref ? (
                            <Link href={provHref} className="jv-prov-link">
                              {offer.provider}
                            </Link>
                          ) : (
                            offer.provider
                          )}
                        </span>
                      ) : (
                        <span className="cf-bad">Book now, no provider fits</span>
                      )
                    ) : (
                      "Auction, 2 min"
                    ),
                  },
                  {
                    k: <K icon="calendar">Deadline</K>,
                    v: (
                      <span className="cf-two">
                        <span>{d.windowH} h after funding</span>
                        <span className="dim">Late: full refund</span>
                      </span>
                    ),
                  },
                  // Limits show only when the person set them.
                  ...(d.regions.length ? [{ k: <K icon="globe">Regions</K>, v: d.regions.join(", ") }] : []),
                  ...(d.allowReplace ? [{ k: <K icon="server">Replacement</K>, v: "Allowed" }] : []),
                ]}
              />
              <details className="ap-more">
                <summary>Technical details</summary>
                <Kv
                  className="cf-kv"
                  rows={[
                    {
                      k: "Network",
                      v: (
                        <>
                          {CHAIN_NAME} <span className="dim num">{CHAIN_ID}</span>
                        </>
                      ),
                    },
                    {
                      k: "Payer",
                      v: s.session ? (
                        <CopyText value={s.session.address} display={short(s.session.address, 8, 6)} label="payer address" />
                      ) : (
                        <span className="dim">Set at sign-in</span>
                      ),
                    },
                    {
                      k: "File digest",
                      v: <CopyText value={d.batch.digest} display={`sha256 ${short(d.batch.digest, 10, 8)}`} label="file digest" />,
                    },
                    {
                      k: "Tokens",
                      v: (
                        <span className="num">
                          about {d.batch.inputTokens.toLocaleString("en-US")} in · up to {d.batch.maxOutputTokens.toLocaleString("en-US")} out
                        </span>
                      ),
                    },
                    { k: "Model revision", v: <span className="ap-id">{m.revision}</span> },
                    {
                      k: "Quote",
                      v:
                        !ready || now === 0 ? (
                          <span className="dim">Checking</span>
                        ) : expired ? (
                          <span className="cf-bad">Expired</span>
                        ) : (
                          <span>
                            <span className="ap-id">{quote!.id}</span> <span className="dim num">{clock(left)}</span>
                          </span>
                        ),
                    },
                  ]}
                />
              </details>
            </section>

            <section className="nb-block" aria-labelledby="cf-rules">
              <div className="ap-sec-head">
                <h2 id="cf-rules" className="ap-h2">
                  Terms
                </h2>
              </div>
              <Kv
                className="cf-kv cf-rules"
                rows={[
                  ...(bookNow
                    ? [
                        { k: <K icon="stop">Stop</K>, v: "Any time before the deadline. Finished rows only." },
                        {
                          k: <K icon="shield">Bond</K>,
                          v: offer ? `${offer.provider} locks ${formatMicro(bondFor(offer.maxBill))} USDG` : "None",
                        },
                      ]
                    : [
                        { k: <K icon="stop">Cancel</K>, v: "Full refund until bids close" },
                        { k: <K icon="refund">No bid</K>, v: "Full refund after 5 min" },
                      ]),
                  { k: <K icon="flag">Challenge</K>, v: "24 h after the bill. No ruling in 72 h: charge back." },
                  ...(policy
                    ? [{ k: <K icon="key">Funding</K>, v: `You, or agent ${policy.agent} up to ${formatMicro(policy.perJob)} USDG` }]
                    : []),
                ]}
              />
            </section>

            {/* Whitepaper §19: say what the checks cannot prove and what the operator controls. */}
            <section className="nb-block" aria-labelledby="cf-limits">
              <div className="ap-sec-head">
                <h2 id="cf-limits" className="ap-h2">
                  Limits <span className="dim">of the checks</span>
                </h2>
              </div>
              <Kv
                className="cf-kv cf-rules"
                rows={[
                  { k: <K icon="pulse">Probes</K>, v: "Can't prove the exact weights or where it ran." },
                  { k: <K icon="server">Dawnbid</K>, v: "Decides which bids get in and keeps your files available." },
                  { k: <K icon="file">Output</K>, v: "Untrusted. Check it before you use it." },
                ]}
              />
            </section>
          </div>

          <aside className="ap-side" aria-labelledby="cf-pay">
            <div className="ap-box cf-pay">
              <h2 id="cf-pay" className="ap-h3">
                Money
              </h2>
              <div className="cf-hold">
                <span className="ap-label nb-k">
                  <Icon name="lock" />
                  Locked now
                </span>
                <Usdg micro={hold} className="ap-big" />
              </div>
              <Kv
                rows={[
                  bookNow
                    ? { k: <K icon="coins">Price</K>, v: offer ? "Fixed, the most you pay" : <span className="dim">None fits</span> }
                    : { k: <K icon="coins">Estimate</K>, v: <Usdg micro={est} /> },
                  { k: <K icon="receipt">Fee</K>, v: "5%, included" },
                  {
                    k: <K icon="gas">Gas</K>,
                    v: (
                      <span className="num">
                        about {GAS_ESTIMATE}
                        <span className="unit">ETH</span>
                      </span>
                    ),
                  },
                ]}
              />

              {overHolds && (
                <div className="ap-alert is-bad" role="alert">
                  <Icon name="warning" />
                  <span>With your open jobs, this passes the 1,000 USDG limit.</span>
                </div>
              )}
              {!supported && (
                <div className="ap-alert is-bad" role="alert">
                  <Icon name="warning" />
                  <span>No route for {d.windowH} h. Pick another window.</span>
                </div>
              )}
              {bookNow && !offer && (
                <div className="ap-alert is-bad" role="alert">
                  <Icon name="warning" />
                  <span>{inst?.reason} Use the auction or another window.</span>
                </div>
              )}
              {expired && (
                <div className="ap-alert is-warn" role="status">
                  <Icon name="warning" />
                  <span>Quote expired. Your batch stays.</span>
                </div>
              )}

              <label className="ap-check cf-ack">
                <input
                  type="checkbox"
                  checked={ack}
                  onChange={(e) => {
                    setAck(e.target.checked);
                    setError(null);
                  }}
                />
                <span>The provider that runs it can read my prompts. No private data inside.</span>
              </label>

              {error && (
                <p className="field-error" role="alert">
                  {error}
                </p>
              )}

              {expired ? (
                <button type="button" className="lp-btn lp-btn-primary lp-btn-lg nb-go" onClick={renew}>
                  <Icon name="retry" />
                  Refresh quote
                </button>
              ) : (
                <button
                  type="button"
                  className="lp-btn lp-btn-primary lp-btn-lg nb-go"
                  onClick={start}
                  disabled={overHolds || !supported || !quote || (bookNow && !offer)}
                >
                  <Icon name="lock" />
                  {s.session ? `Sign and lock ${formatMicro(hold)} USDG` : "Sign in to fund"}
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>

      <SignInDialog open={signing} onClose={() => setSigning(false)} onDone={() => setFunding("sign")} />

      <Dialog open={funding !== "idle"} onClose={() => funding === "sign" && setFunding("idle")} title="Fund escrow">
        <div className="ap-stack">
          <Kv
            rows={[
              { k: <K icon="lock">Lock</K>, v: <Usdg micro={hold} /> },
              {
                k: <K icon="gas">Gas</K>,
                v: (
                  <span className="num">
                    about {GAS_ESTIMATE}
                    <span className="unit">ETH</span>
                  </span>
                ),
              },
            ]}
          />
          <p className="ap-note">Simulated. No real funds move.</p>
          {funding === "pending" ? (
            <p className="ap-loading" role="status">
              <span className="ap-spinner" aria-hidden="true" />
              Confirming on {CHAIN_NAME}
            </p>
          ) : (
            <div className="ap-actions is-end">
              <button type="button" className="lp-btn" onClick={() => setFunding("idle")}>
                Reject
              </button>
              <button type="button" className="lp-btn lp-btn-primary" onClick={sendFunding}>
                Approve
              </button>
            </div>
          )}
        </div>
      </Dialog>
    </div>
  );
}
