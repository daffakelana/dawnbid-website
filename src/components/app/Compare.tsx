"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { WINDOWS_H, type WindowH } from "@/lib/dawnbid";
import { formatRate, getModel, WINDOW_FACTOR } from "@/lib/models";
import { providerHref } from "@/lib/providerRecord";
import {
  auctionProjection,
  bondFor,
  estimateFor,
  hex,
  instantQuote,
  PACK_MIN,
  parseMicro,
  updateDraft,
  useAppState,
  type BookMode,
  type Draft,
  type StandingOffer,
} from "@/lib/store";
import { draftProblems, K } from "./NewBatch";
import { Empty, FlowSteps, Icon, Kv, Loading, Meta, PageHead, Section, Usdg, useNow } from "./ui";

/* ---------- Quote: the signed terms for this draft, valid five minutes (whitepaper §5) ---------- */

export const QUOTE_MS = 5 * 60_000;
const QUOTE_KEY = "dawnbid-quote-v1";

export type Quote = { id: string; at: number; print: string };

/**
 * What the quote binds (whitepaper §5): file, model, window, budget, regions, replacement and
 * how it is booked. A quote to book now also binds the provider and its rates, which follow
 * from the same inputs. Changing any of them needs a new quote. On this screen picking asks
 * for one; on confirm the person has to refresh it.
 */
export function draftPrint(d: Draft) {
  return [
    d.batch?.digest ?? "",
    d.model,
    d.windowH,
    d.budget.trim(),
    [...d.regions].sort().join(","),
    d.allowReplace ? "r" : "-",
    d.mode,
  ].join("|");
}

function readQuote(): Quote | null {
  try {
    const raw = sessionStorage.getItem(QUOTE_KEY);
    return raw ? (JSON.parse(raw) as Quote) : null;
  } catch {
    return null;
  }
}

/**
 * The quote for the current draft. `fresh` asks for a new one on arrival when
 * there is none for this draft or it has run out (the compare screen); without
 * it, an expired quote stays expired until the person asks again (confirm).
 * A new quote never changes the draft.
 */
export function useQuote(d: Draft, fresh: boolean) {
  const print = draftPrint(d);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [ready, setReady] = useState(false);

  const renew = useCallback(() => {
    const q = { id: `q_${hex(3)}`, at: Date.now(), print };
    try {
      sessionStorage.setItem(QUOTE_KEY, JSON.stringify(q));
    } catch {
      /* private mode: keep it in memory */
    }
    setQuote(q);
  }, [print]);

  useEffect(() => {
    const q = readQuote();
    const usable = q && q.print === print;
    if (usable && (!fresh || Date.now() - q.at < QUOTE_MS)) setQuote(q);
    else if (fresh) renew();
    else setQuote(null);
    setReady(true);
  }, [print, fresh, renew]);

  return { quote, ready, renew };
}

const PACK_LABEL = `${PACK_MIN} min`;

export function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export const timeFmt = (t: number, utc = false) =>
  new Date(t).toLocaleString("en-US", {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    ...(utc ? { timeZone: "UTC" } : {}),
  });


/* ---------- Booking mode and windows ---------- */

const MODES: { id: BookMode; label: string; icon: "gavel" | "play" }[] = [
  { id: "auction", label: "Auction", icon: "gavel" },
  { id: "now", label: "Book now", icon: "play" },
];

type Kind = "bookable" | "estimate" | "over" | "unavailable";

const KIND_WORD: Record<Kind, string> = {
  bookable: "Bookable",
  estimate: "Estimate only",
  over: "Over budget",
  unavailable: "Not available",
};

type Win = {
  kind: Kind;
  reason: string;
  /** An auction estimate, or the fixed price when booking now. */
  estimate: bigint | null;
  offer: StandingOffer | null;
  /** Projected start and finish, minutes after funding. */
  proj: { startMin: number; finishMin: number } | null;
};

function classify(d: Draft, w: WindowH): Win {
  const m = getModel(d.model)!;
  const b = d.batch!;
  const budget = parseMicro(d.budget) ?? BigInt(0);
  const no = (reason: string): Win => ({ kind: "unavailable", reason, estimate: null, offer: null, proj: null });
  if (!m.windows.includes(w)) return no("No ready provider for this window.");
  if (d.regions.length && !m.regions.some((r) => d.regions.includes(r as never)))
    return no(`No ready provider in ${d.regions.join(", ")}. Model runs in ${m.regions.join(", ")}.`);
  if (d.mode === "now") {
    const q = instantQuote(d, w);
    if (q.offer)
      return { kind: "bookable", reason: "Fixed price fits your budget.", estimate: q.offer.maxBill, offer: q.offer, proj: q.offer };
    if (q.lowest !== null) return { kind: "over", reason: q.reason, estimate: q.lowest, offer: null, proj: null };
    return no(q.reason);
  }
  const proj = auctionProjection(d, w);
  // Section 5: a provider qualifies only when projected delivery comes before the deadline.
  if (proj && proj.finishMin > w * 60) return no("Too much work to finish in time.");
  const est = estimateFor(d.model, w, b.inputTokens, b.maxOutputTokens)!;
  if (est > budget) return { kind: "estimate", reason: "Estimate is above your budget. Bids may not come.", estimate: est, offer: null, proj };
  return { kind: "bookable", reason: "Fits your budget.", estimate: est, offer: null, proj };
}

export function Compare() {
  const s = useAppState();
  const router = useRouter();
  const now = useNow(1000);
  const d = s.draft;
  const problems = s.hydrated ? draftProblems(d, s.usdg) : [];
  const { quote, ready, renew } = useQuote(d, s.hydrated && problems.length === 0);

  if (!s.hydrated) return <Loading what="your draft" />;

  if (problems.length) {
    return (
      <div className="ap-page">
        <PageHead title="Compare windows" actions={<FlowSteps current={1} reachable={0} />} />
        <div className="ap-sec">
          <Empty
            title="Finish the batch first"
            art="batch-file"
            action={
              <Link href="/app/new" className="lp-btn lp-btn-primary">
                Back to the batch
              </Link>
            }
          >
            {problems[0]}
          </Empty>
        </div>
      </div>
    );
  }

  const m = getModel(d.model)!;
  const budget = parseMicro(d.budget)!;
  const rows = WINDOWS_H.map((w) => ({ w, ...classify(d, w) }));
  const bookable = rows.filter((r) => r.kind === "bookable").length;
  // Windows held back by the same constraint share one line.
  const others: { ws: WindowH[]; kind: Kind; reason: string }[] = [];
  for (const r of rows) {
    if (r.kind === "bookable") continue;
    const g = others.find((o) => o.kind === r.kind && o.reason === r.reason);
    if (g) g.ws.push(r.w);
    else others.push({ ws: [r.w], kind: r.kind, reason: r.reason });
  }
  const picked = rows.find((r) => r.w === d.windowH)!;
  const left = quote ? Math.min(QUOTE_MS, quote.at + QUOTE_MS - now) : 0;
  const expired = ready && now > 0 && (!quote || left <= 0);
  const bookNow = d.mode === "now";
  const back = !bookNow && picked.estimate !== null && picked.estimate <= budget ? budget - picked.estimate : null;
  const due = now + picked.w * 3600_000;
  const f = WINDOW_FACTOR[picked.w];
  const offer = picked.offer;
  const canGo = bookNow ? !!offer : picked.kind !== "unavailable";
  const at = (min: number) => timeFmt(now + min * 60_000);

  const projected = {
    k: <K icon="clock">Projected</K>,
    v:
      now > 0 && picked.proj ? (
        <span className="cf-two">
          <span className="num">
            Start {at(picked.proj.startMin)} · finish {at(picked.proj.finishMin)}
          </span>
          <span className="dim">Estimate, packaging {PACK_LABEL} included</span>
        </span>
      ) : (
        <span className="dim">No route</span>
      ),
  };
  const deadline = [
    { k: <K icon="calendar">Deadline</K>, v: `${picked.w} h after funding` },
    {
      k: <K icon="calendar">Due</K>,
      v:
        now > 0 ? (
          <span className="num">
            {timeFmt(due)} <span className="dim">· {timeFmt(due, true)} UTC</span>
          </span>
        ) : (
          "\u00a0"
        ),
    },
  ];
  const href = offer ? providerHref(offer.provider) : null;

  const pickRows = bookNow
    ? [
        {
          k: <K icon="server">Provider</K>,
          v: offer ? (
            <span>
              {href ? (
                <Link href={href} className="jv-prov-link">
                  {offer.provider}
                </Link>
              ) : (
                offer.provider
              )}{" "}
              <span className="dim">{offer.region}</span>
            </span>
          ) : (
            <span className="dim">None fits</span>
          ),
        },
        projected,
        ...deadline,
        {
          k: <K icon="coins">Per 1M</K>,
          v: offer ? (
            <span className="num">
              {formatRate(offer.rateIn)} in · {formatRate(offer.rateOut)} out
            </span>
          ) : (
            <span className="dim">None fits</span>
          ),
        },
        { k: <K icon="shield">Bond</K>, v: offer ? <Usdg micro={bondFor(offer.maxBill)} /> : <span className="dim">None</span> },
        {
          k: <K icon="lock">Hold</K>,
          v: picked.estimate !== null ? <Usdg micro={picked.estimate} /> : <span className="dim">None fits</span>,
        },
      ]
    : [
        { k: <K icon="gavel">Auction</K>, v: "2 min after funding" },
        projected,
        ...deadline,
        {
          k: <K icon="coins">Per 1M</K>,
          v:
            picked.kind !== "unavailable" ? (
              <span className="num">
                {formatRate(m.rateIn * f)} in · {formatRate(m.rateOut * f)} out
              </span>
            ) : (
              <span className="dim">No route</span>
            ),
        },
        {
          k: <K icon="coins">Estimate</K>,
          v: picked.estimate !== null ? <Usdg micro={picked.estimate} /> : <span className="dim">No route</span>,
        },
        {
          k: <K icon="refund">Back at award</K>,
          v:
            back !== null ? (
              <span>
                <span className="dim">about </span>
                <Usdg micro={back} />
              </span>
            ) : (
              <span className="dim">Depends on bids</span>
            ),
        },
        { k: <K icon="lock">Hold</K>, v: <Usdg micro={budget} /> },
      ];

  return (
    <div className="ap-page">
      <PageHead
        title="Compare windows"
        context="Estimates. Your budget is the most you pay."
        actions={<FlowSteps current={1} reachable={2} />}
      />

      <Section
        id="cp-win"
        title={`${bookable} of 6`}
        dim="fit your budget"
        aside={
          <span className="cp-quote">
            {!ready || now === 0 ? (
              <span>Quoting</span>
            ) : expired ? (
              <span className="cp-quote-state is-warn nb-k">
                <Icon name="warning" />
                Quote expired
              </span>
            ) : (
              <span className="nb-k" title="Quote holds for 5 minutes">
                <Icon name="clock" />
                <span className="ap-id">{quote!.id}</span>
                <span className="num cp-quote-left">{clock(left)}</span>
              </span>
            )}
            <button type="button" className="lp-btn lp-btn-sm" onClick={renew}>
              <Icon name="retry" />
              Refresh quote
            </button>
          </span>
        }
      >
        <div className="cp-mode">
          <div className="seg" role="radiogroup" aria-label="How to book">
            {MODES.map((mo) => (
              <button
                key={mo.id}
                type="button"
                role="radio"
                aria-checked={d.mode === mo.id}
                onClick={() => updateDraft({ mode: mo.id })}
              >
                <Icon name={mo.icon} />
                {mo.label}
              </button>
            ))}
          </div>
          <p className="ap-note">
            {bookNow ? "Fixed price from one ready provider. No auction." : "Providers bid for 2 min. Often lower."}
          </p>
        </div>

        <div className="cp-grid" role="radiogroup" aria-label="Delivery window">
          {rows.map((r) => {
            const on = d.windowH === r.w;
            const off = r.kind === "unavailable" || (bookNow && r.kind === "over");
            return (
              <button
                key={r.w}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={off}
                className={`cp-win is-${r.kind}${on ? " is-on" : ""}`}
                onClick={() => updateDraft({ windowH: r.w })}
              >
                <span className="cp-w num">{r.w} h</span>
                <span className="cp-state">
                  <span className="dot" aria-hidden="true" />
                  {KIND_WORD[r.kind]}
                </span>
                {r.estimate !== null ? (
                  <span className="cp-price">
                    <span className="cp-cap">{bookNow ? (r.kind === "over" ? "From" : "Fixed") : "About"}</span>
                    <Usdg micro={r.estimate} />
                  </span>
                ) : (
                  <span className="cp-price is-none">No route</span>
                )}
                <span className="cp-due">
                  {now > 0 && !off ? (
                    <Meta icon="calendar" label="Due if funded now">
                      {timeFmt(now + r.w * 3600_000)}
                    </Meta>
                  ) : (
                    "\u00a0"
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* The head already says how many fit; only explain the misses. */}
        {others.length > 0 ? (
          <div className="cp-why">
            <h3 className="ap-h3">{bookable === 0 ? "Why none fit" : "Why not the others"}</h3>
            <ul>
              {others.map((r) => (
                <li key={r.ws.join("-")}>
                  <span className="cp-why-w num">{r.ws.length === 6 ? "All six" : `${r.ws.join(", ")} h`}</span>
                  <span className={`cp-k is-${r.kind}`}>
                    <span className="dot" aria-hidden="true" />
                    {KIND_WORD[r.kind]}
                  </span>
                  <span className="cp-why-r">{r.reason}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Section>

      <Section id="cp-pick" title={`${picked.w} h`} dim={bookNow ? "booked now" : "by auction"}>
        <div className="ap-two cp-pick">
          <Kv className="cp-kv" rows={pickRows} total />
          <div className="cp-next">
            {/* Only say something when the pick has a problem. */}
            {(bookNow ? !offer : picked.kind === "unavailable" || picked.kind === "estimate") && (
              <p className="ap-p">
                {bookNow
                  ? `${picked.reason} Try the auction or another window.`
                  : picked.kind === "unavailable"
                    ? "No route. Pick another window."
                    : "Bids may not reach your budget."}
              </p>
            )}
            {expired && (
              <div className="ap-alert is-warn" role="status">
                <Icon name="warning" />
                <span>Quote expired. Refresh it to go on.</span>
              </div>
            )}
            <div className="ap-actions cp-acts">
              <Link href="/app/new" className="lp-btn lp-btn-lg">
                Back
              </Link>
              {expired ? (
                <button type="button" className="lp-btn lp-btn-primary lp-btn-lg" onClick={renew}>
                  <Icon name="retry" />
                  Refresh quote
                </button>
              ) : (
                <button
                  type="button"
                  className="lp-btn lp-btn-primary lp-btn-lg"
                  disabled={!canGo || !quote}
                  onClick={() => router.push("/app/new/confirm")}
                >
                  Review and fund
                  <Icon name="chevronRight" />
                </button>
              )}
            </div>
          </div>
        </div>
      </Section>
    </div>
  );
}
