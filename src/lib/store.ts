"use client";

// Prototype state for the buyer app. Everything lives in this browser's
// localStorage: wallet session, balances, the batch draft, jobs and the ledger.
// Money is kept as micro-USDG strings so it survives JSON.

import { useSyncExternalStore } from "react";
import { PILOT_JOB_LIMIT, type WindowH, providerCredit, protocolFee } from "./dawnbid";
import { getModel, runMinutes, WINDOW_FACTOR } from "./models";
import { PUBLIC_RECORDS } from "./providerRecord";
import type { ParsedBatch } from "./jsonl";

export const STORE_KEY = "dawnbid-app-v1";
export const CHAIN_ID = 4663;
export const CHAIN_NAME = "Robinhood Chain";
export const OPEN_HOLD_LIMIT = BigInt(1000) * BigInt(1_000_000);

// Demo clock. The 2 minute auction runs at 6x, execution is compressed further.
export const SPEED = 6;
export const AUCTION_MS = 20_000; // T + 120 s
export const NO_AWARD_MS = 50_000; // T + 300 s
export const RUN_MS = 40_000;
export const CHALLENGE_MS = 24 * 60 * 60 * 1000;
export const LEASE_ROWS = 64;
/** Share of the run spent queued before the first lease, and where packaging starts. */
export const QUEUE_SHARE = 0.06;
export const PACK_SHARE = 0.94;
/** After a stop, the provider still packages the rows it finished (section 10). */
export const STOP_PACK_MS = 4_000;
/** Packaging and delivery time added to every projected finish (section 5). */
export const PACK_MIN = 5;
/** Reviewers have 72 h from a challenge. After that the buyer gets the held charge back (section 9). */
export const RULING_MS = 72 * 60 * 60 * 1000;
/** Inputs and outputs are removed 30 days after the job closes (section 19). */
export const KEEP_FILES_MS = 30 * 24 * 60 * 60 * 1000;

export const START_USDG = "24500000";
export const START_ETH = 0.0042;
const GAS_FUND = 0.000041;
const GAS_SIGN = 0.000012;

export type Region = "US" | "EU" | "APAC";
export const REGIONS: Region[] = ["US", "EU", "APAC"];

/** Section 5: a fixed price from one ready provider now, or a two minute reverse auction. */
export type BookMode = "auction" | "now";

export type Draft = {
  batch: ParsedBatch | null;
  source: "file" | "example" | "editor" | "retry" | null;
  model: string;
  budget: string; // as typed
  windowH: WindowH;
  regions: Region[];
  allowReplace: boolean;
  mode: BookMode;
};

export type OfferRec = {
  id: string;
  provider: string;
  region: Region;
  rateIn: number;
  rateOut: number;
  maxBill: string;
  deliveryMin: number;
  arrivesAtSec: number;
  seq: number;
  verdict: "eligible" | "over-budget" | "too-late" | "region";
};

export type Part = {
  provider: string;
  rateIn: number;
  rateOut: number;
  rows: number;
  inputTokens: number;
  outputTokens: number;
  credit: string;
};

export type Job = {
  id: string;
  createdAt: number;
  model: string;
  windowH: WindowH;
  budget: string;
  fileName: string;
  digest: string;
  rows: number;
  ids: string[];
  regions: Region[];
  allowReplace: boolean;
  inputTokens: number;
  maxOutputTokens: number;
  fundTx: string;
  offers: OfferRec[];
  winner: string | null;
  replacement: { atRow: number; from: string; to: string } | null;
  parts: Part[];
  failedIds: { id: string; reason: string }[];
  credit: string;
  fee: string;
  charge: string;
  refund: string; // total returned: awardRelease + what comes back at settlement
  /** Hold minus the winning ceiling, returned at award (section 8). Missing on older demo jobs. */
  awardRelease?: string;
  phase: "auction" | "running" | "delivered" | "no-award" | "cancelled" | "final";
  /**
   * Buyer stop (sections 9 and 10), fixed once. Rows from `row` on never ran and are not
   * billed. A stop with no accepted row moves the job to "cancelled" with a full refund.
   */
  stop?: { at: number; row: number; tx: string };
  challenge: { at: number; reason: string; rows: string } | null;
  closedEarly: boolean; // challenge window ended with the demo button
  /** Missing on older demo jobs, which were all auctions. */
  mode?: BookMode;
  /** The provider's job bond: 10% of the ceiling, rounded up, from its own USDG (section 10). */
  bond?: string;
  /** How a challenge ended: a reviewer ruling, or the 72 h timeout refund. */
  ruling?: Ruling;
};

export type Ruling = {
  at: number;
  kind: "kept" | "corrected" | "timeout";
  tx: string;
  reason: string;
  /** Billed rows the reviewers took off the bill. */
  removedRows?: number;
  /** The proposed bill before the ruling, kept for the record. */
  before: { credit: string; fee: string; charge: string };
};

export type LedgerKind = "hold" | "refund" | "charge" | "settled" | "gas" | "demo-deposit" | "withdraw" | "policy";

export type Entry = {
  id: string;
  at: number;
  kind: LedgerKind;
  amount: string; // micro-USDG, signed from the buyer's point of view; "0" for gas rows
  eth?: number;
  jobId?: string;
  tx: string;
  note: string;
  /** Which of the two section 8 refunds this is, or a refund from a challenge. Match on this, not on the note text. */
  stage?: "award" | "settle" | "ruling";
};

/** A signed spending policy for an agent (whitepaper section 12). Amounts in micro-USDG. */
export type Policy = {
  id: string;
  agent: string;
  perJob: string;
  /** Lifetime cap. Older demo data stored it as perDay, so read it with policyCap(). */
  lifetime?: string;
  /** @deprecated older demo data only */
  perDay?: string;
  models: string[];
  regions?: Region[]; // empty or missing: any region
  maxWindowH?: WindowH;
  concurrent?: number;
  canStop?: boolean;
  sessionKey?: string; // the agent's own session public key
  digest?: string; // versioned digest of the signed terms
  expiresAt: number;
  createdAt: number;
  revoked: boolean;
  revokedAt?: number;
  tx?: string;
};

export function policyCap(p: Policy) {
  return p.lifetime ?? p.perDay ?? "0";
}

export type Session = {
  address: string;
  nonce: string;
  issuedAt: number;
  expiresAt: number;
  chainId: number;
};

export type State = {
  hydrated: boolean;
  session: Session | null;
  usdg: string; // available in the wallet
  eth: number;
  draft: Draft;
  jobs: Job[];
  ledger: Entry[];
  policies: Policy[];
};

export const EMPTY_DRAFT: Draft = {
  batch: null,
  source: null,
  model: "llama-3.1-8b",
  budget: "2.00",
  windowH: 6,
  regions: [],
  // Off until the buyer opts in (whitepaper §7: "If the buyer opted in").
  allowReplace: false,
  mode: "auction",
};

const INITIAL: State = {
  hydrated: false,
  session: null,
  usdg: START_USDG,
  eth: START_ETH,
  draft: EMPTY_DRAFT,
  jobs: [],
  ledger: [],
  policies: [],
};

// ---------- helpers ----------

export function hex(n: number) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const txHash = () => `0x${hex(32)}`;

export function short(h: string, head = 6, tail = 4) {
  return h.length > head + tail + 1 ? `${h.slice(0, head)}…${h.slice(-tail)}` : h;
}

function seedOf(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rng(seed: string) {
  let a = seedOf(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const B = (s: string | number | bigint) => BigInt(s);

/** Highest bill a route could charge: all input tokens plus every row's max_tokens, plus the fee. */
export function maxBillFor(inputTokens: number, maxOutput: number, rateIn: number, rateOut: number) {
  const credit = providerCredit(B(inputTokens), B(maxOutput), B(Math.round(rateIn)), B(Math.round(rateOut)));
  return credit + protocolFee(credit);
}

/** Estimated max bill for a model and window, from the market's clearing rate. */
export function estimateFor(modelId: string, windowH: WindowH, inputTokens: number, maxOutput: number) {
  const m = getModel(modelId);
  if (!m) return null;
  const f = WINDOW_FACTOR[windowH];
  return maxBillFor(inputTokens, maxOutput, m.rateIn * f, m.rateOut * f);
}

/** USDG still locked for jobs that have not delivered. After award only the ceiling stays held. */
export function openHolds(s: State) {
  return s.jobs
    .filter((j) => j.phase === "auction" || j.phase === "running")
    .reduce((acc, j) => acc + B(j.budget) - (j.phase === "running" ? B(j.awardRelease ?? "0") : BigInt(0)), BigInt(0));
}

export function inChallenge(s: State) {
  return s.jobs.filter((j) => j.phase === "delivered").reduce((acc, j) => acc + B(j.charge), BigInt(0));
}

// ---------- store plumbing ----------

let state: State = INITIAL;
const listeners = new Set<() => void>();
let loaded = false;

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<State>;
      state = { ...INITIAL, ...saved, draft: { ...EMPTY_DRAFT, ...saved.draft }, hydrated: true };
    } else {
      state = { ...INITIAL, hydrated: true };
    }
  } catch {
    state = { ...INITIAL, hydrated: true };
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== STORE_KEY) return;
    loaded = false;
    load();
    emit();
  });
}

function persist() {
  try {
    const { hydrated: _h, ...rest } = state;
    void _h;
    localStorage.setItem(STORE_KEY, JSON.stringify(rest));
  } catch {
    // Storage full or blocked: the app keeps working for this visit.
  }
}

function emit() {
  listeners.forEach((l) => l());
}

export function setState(fn: (s: State) => State) {
  load();
  state = fn(state);
  persist();
  emit();
}

export function getState() {
  load();
  return state;
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(getState()),
    () => select(INITIAL),
  );
}

// ---------- wallet ----------

export const DEMO_ADDRESS = "0x7a3f9e21b04c55d8e6a1f3c2d9b8a7e6f5c4c19e";

export function siweMessage(nonce: string, issuedAt: number, expiresAt: number) {
  const host = typeof window !== "undefined" ? window.location.host : "localhost";
  return [
    `${host} wants you to sign in with your Ethereum account:`,
    DEMO_ADDRESS,
    "",
    "Sign in to DawnBid. This signature does not move funds or approve spending.",
    "",
    `URI: ${typeof window !== "undefined" ? window.location.origin : ""}`,
    "Version: 1",
    `Chain ID: ${CHAIN_ID}`,
    `Nonce: ${nonce}`,
    `Issued At: ${new Date(issuedAt).toISOString()}`,
    `Expiration Time: ${new Date(expiresAt).toISOString()}`,
  ].join("\n");
}

export function signIn(nonce: string, issuedAt: number, expiresAt: number) {
  setState((s) => ({
    ...s,
    session: { address: DEMO_ADDRESS, nonce, issuedAt, expiresAt, chainId: CHAIN_ID },
  }));
}

export function signOut() {
  setState((s) => ({ ...s, session: null }));
}

export function addDemoUsdg(amount = "10000000") {
  setState((s) => ({
    ...s,
    usdg: (B(s.usdg) + B(amount)).toString(),
    ledger: [
      {
        id: hex(6),
        at: Date.now(),
        kind: "demo-deposit",
        amount,
        tx: txHash(),
        note: "Demo USDG added",
      },
      ...s.ledger,
    ],
  }));
}

export function resetDemo() {
  setState(() => ({ ...INITIAL, hydrated: true }));
}

// ---------- draft ----------

export function updateDraft(patch: Partial<Draft>) {
  setState((s) => ({ ...s, draft: { ...s.draft, ...patch } }));
}

export function clearDraft() {
  setState((s) => ({ ...s, draft: { ...EMPTY_DRAFT, model: s.draft.model } }));
}

// ---------- jobs ----------

// The example providers and the models each has ready routes for (lib/providerRecord.ts).
const POOLS: { name: string; region: Region; models: string[] }[] = PUBLIC_RECORDS.map((r) => ({
  name: r.name,
  region: r.region,
  models: r.models,
}));

const FAIL_REASONS = [
  "Generation stopped before any text was returned.",
  "Row timed out on the provider after 3 attempts.",
];

function buildOffers(
  id: string,
  modelId: string,
  windowH: WindowH,
  budget: bigint,
  regions: Region[],
  inputTokens: number,
  maxOutput: number,
): OfferRec[] {
  const m = getModel(modelId)!;
  const r = rng(`${id}:offers`);
  const f = WINDOW_FACTOR[windowH];
  // Only providers with a ready route for this model are invited.
  const serving = POOLS.filter((p) => p.models.includes(modelId));
  const from = serving.length ? serving : POOLS;
  const count = Math.max(1, Math.min(5, m.providersReady, from.length));
  const pools = [...from].sort(() => r() - 0.5).slice(0, count);
  const arrivals = pools.map(() => Math.round(8 + r() * 104)).sort((a, b) => a - b);
  return pools.map((p, i) => {
    const mult = 0.8 + r() * 0.42;
    const rateIn = Math.round(m.rateIn * f * mult);
    const rateOut = Math.round(m.rateOut * f * mult);
    const maxBill = maxBillFor(inputTokens, maxOutput, rateIn, rateOut);
    const deliveryMin = Math.max(12, Math.round(windowH * 60 * (0.35 + r() * 0.85)));
    let verdict: OfferRec["verdict"] = "eligible";
    if (regions.length && !regions.includes(p.region)) verdict = "region";
    else if (maxBill > budget) verdict = "over-budget";
    else if (deliveryMin > windowH * 60) verdict = "too-late";
    return {
      id: String.fromCharCode(65 + i),
      provider: p.name,
      region: p.region,
      rateIn,
      rateOut,
      maxBill: maxBill.toString(),
      deliveryMin,
      arrivesAtSec: arrivals[i],
      seq: i + 1,
      verdict,
    };
  });
}

export function rankOffers(offers: OfferRec[]) {
  return offers
    .filter((o) => o.verdict === "eligible")
    .sort((a, b) => {
      const d = B(a.maxBill) - B(b.maxBill);
      if (d !== BigInt(0)) return d < BigInt(0) ? -1 : 1;
      if (a.deliveryMin !== b.deliveryMin) return a.deliveryMin - b.deliveryMin;
      return a.seq - b.seq;
    });
}

// ---------- standing offers: booking now and projected times (section 5) ----------

export type StandingOffer = {
  provider: string;
  region: Region;
  rateIn: number;
  rateOut: number;
  maxBill: bigint;
  /** Earliest free slot, minutes after funding. */
  startMin: number;
  /** Projected delivery, minutes after funding: slot, conservative run time and packaging. */
  finishMin: number;
};

/**
 * Prices that ready providers publish for a model and window, with their earliest free slot.
 * The same inputs give the same answer, so the screens and the booking agree.
 */
export function standingOffers(modelId: string, windowH: WindowH, inputTokens: number, maxOutput: number): StandingOffer[] {
  const m = getModel(modelId);
  if (!m || !m.windows.includes(windowH)) return [];
  const f = WINDOW_FACTOR[windowH];
  const run = runMinutes(m, inputTokens, maxOutput);
  return POOLS.filter((p) => p.models.includes(modelId)).map((p) => {
    const r = rng(`${p.name}:${modelId}:${windowH}:standing`);
    // A fixed price now usually sits above what a two minute auction clears at (section 1).
    const mult = 1.02 + r() * 0.16;
    const rateIn = Math.round(m.rateIn * f * mult);
    const rateOut = Math.round(m.rateOut * f * mult);
    const startMin = Math.round(2 + r() * Math.min(40, windowH * 18));
    return {
      provider: p.name,
      region: p.region,
      rateIn,
      rateOut,
      maxBill: maxBillFor(inputTokens, maxOutput, rateIn, rateOut),
      startMin,
      finishMin: startMin + run + PACK_MIN,
    };
  });
}

export type Instant = { offer: StandingOffer | null; backup: StandingOffer | null; reason: string; lowest: bigint | null };

/**
 * The fixed-price quote for booking now: the cheapest ready provider inside the regions
 * that finishes before the deadline and fits the budget, then the earliest finish.
 */
export function instantQuote(d: Draft, windowH: WindowH = d.windowH): Instant {
  const none = (reason: string, lowest: bigint | null = null): Instant => ({ offer: null, backup: null, reason, lowest });
  if (!d.batch) return none("Add a batch file first.");
  const all = standingOffers(d.model, windowH, d.batch.inputTokens, d.batch.maxOutputTokens);
  if (!all.length) return none("No ready provider for this window.");
  const inRegion = d.regions.length ? all.filter((o) => d.regions.includes(o.region)) : all;
  if (!inRegion.length) return none(`No ready provider in ${d.regions.join(", ")}.`);
  const onTime = inRegion.filter((o) => o.finishMin <= windowH * 60);
  if (!onTime.length) return none("No ready provider finishes in time.");
  const budget = parseMicro(d.budget) ?? BigInt(0);
  const sorted = [...onTime].sort((a, b) =>
    a.maxBill !== b.maxBill ? (a.maxBill < b.maxBill ? -1 : 1) : a.finishMin - b.finishMin || a.provider.localeCompare(b.provider),
  );
  const fits = sorted.filter((o) => o.maxBill <= budget);
  if (!fits.length) return none("Lowest fixed price is above your budget.", sorted[0].maxBill);
  return { offer: fits[0], backup: fits[1] ?? null, reason: "", lowest: fits[0].maxBill };
}

/**
 * Projected start and finish for an auction, in minutes after funding. Estimates only:
 * the award at T + 2 min, then the earliest free slot, the run and packaging.
 */
export function auctionProjection(d: Draft, windowH: WindowH = d.windowH) {
  if (!d.batch) return null;
  const all = standingOffers(d.model, windowH, d.batch.inputTokens, d.batch.maxOutputTokens);
  const inRegion = d.regions.length ? all.filter((o) => d.regions.includes(o.region)) : all;
  if (!inRegion.length) return null;
  const first = inRegion.reduce((a, o) => (o.startMin < a.startMin ? o : a));
  const award = Math.ceil(AUCTION_MS * SPEED / 60_000);
  return { startMin: award + first.startMin, finishMin: award + first.finishMin };
}

/** A provider's bond for one job: 10% of the ceiling, rounded up (section 10). */
export const bondFor = (ceiling: bigint) => (ceiling + BigInt(9)) / BigInt(10);

function usageFor(rows: number, inputTokens: number, maxOutput: number, ratio: number) {
  return {
    rows,
    inputTokens: Math.round(inputTokens * ratio),
    outputTokens: Math.round(maxOutput * ratio),
  };
}

export type CreateResult = { ok: true; id: string } | { ok: false; error: string };

export function createJob(): CreateResult {
  const s = getState();
  const d = s.draft;
  if (!s.session) return { ok: false, error: "Sign in with your wallet first." };
  if (!d.batch || d.batch.issueCount > 0) return { ok: false, error: "The batch file has problems to fix first." };
  const typed = parseMicro(d.budget);
  if (typed === null || typed <= BigInt(0)) return { ok: false, error: "Enter a budget." };
  if (typed > PILOT_JOB_LIMIT) return { ok: false, error: "The pilot allows up to 25 USDG per job." };
  // Booking now locks the quoted maximum. An auction locks the whole budget until award (section 5).
  const bookNow = d.mode === "now";
  const instant = bookNow ? instantQuote(d) : null;
  if (instant && !instant.offer) return { ok: false, error: `${instant.reason} Pick another window or use the auction.` };
  const budget = instant?.offer ? instant.offer.maxBill : typed;
  if (budget > B(s.usdg)) return { ok: false, error: "Not enough USDG in the wallet for this budget." };
  if (openHolds(s) + budget > OPEN_HOLD_LIMIT)
    return { ok: false, error: "This would pass the pilot limit of 1,000 USDG in open holds." };
  if (s.eth < GAS_FUND) return { ok: false, error: "Not enough ETH for network gas." };

  const id = `job_${hex(4)}`;
  const batch = d.batch;
  const asOffer = (o: StandingOffer, i: number): OfferRec => ({
    id: String.fromCharCode(65 + i),
    provider: o.provider,
    region: o.region,
    rateIn: o.rateIn,
    rateOut: o.rateOut,
    maxBill: o.maxBill.toString(),
    deliveryMin: o.finishMin,
    arrivesAtSec: 0,
    seq: i + 1,
    verdict: "eligible",
  });
  const offers = instant?.offer
    ? [asOffer(instant.offer, 0)]
    : buildOffers(id, d.model, d.windowH, budget, d.regions, batch.inputTokens, batch.maxOutputTokens);
  const ranked = rankOffers(offers);
  const winner = ranked[0] ?? null;
  // Booking now has no bids to fall back on; the next ready provider can still take over.
  const nextInLine = instant ? (instant.backup ? asOffer(instant.backup, 1) : undefined) : ranked[1];
  const r = rng(`${id}:run`);

  // Rows that fail are not billed.
  const failCount = batch.rows >= 200 ? Math.max(1, Math.round(batch.rows * (0.001 + r() * 0.003))) : 0;
  const failedIds: Job["failedIds"] = [];
  const picked = new Set<number>();
  while (failedIds.length < failCount) {
    const i = Math.floor(r() * batch.ids.length);
    if (picked.has(i)) continue;
    picked.add(i);
    failedIds.push({ id: batch.ids[i], reason: FAIL_REASONS[failedIds.length % FAIL_REASONS.length] });
  }
  const okRows = batch.rows - failCount;
  const okShare = batch.rows ? okRows / batch.rows : 0;
  const outRatio = 0.52 + r() * 0.2; // share of max_tokens actually generated

  const parts: Part[] = [];
  let replacement: Job["replacement"] = null;
  if (winner) {
    const backup = nextInLine;
    const swap = d.allowReplace && backup && r() < 0.35;
    const split = swap ? 0.3 + r() * 0.3 : 1;
    const pieces: [OfferRec, number][] = swap ? [[winner, split], [backup!, 1 - split]] : [[winner, 1]];
    for (const [o, share] of pieces) {
      const u = usageFor(Math.round(okRows * share), batch.inputTokens * okShare, batch.maxOutputTokens * okShare * outRatio, share);
      // A replacement can only lower either rate (section 7), so the ceiling still holds.
      const rateIn = o === winner ? o.rateIn : Math.min(o.rateIn, winner.rateIn);
      const rateOut = o === winner ? o.rateOut : Math.min(o.rateOut, winner.rateOut);
      parts.push({
        provider: o.provider,
        rateIn,
        rateOut,
        ...u,
        credit: providerCredit(B(u.inputTokens), B(u.outputTokens), B(rateIn), B(rateOut)).toString(),
      });
    }
    if (swap) replacement = { atRow: Math.round(batch.rows * split), from: winner.provider, to: backup!.provider };
  }
  const credit = parts.reduce((a, p) => a + B(p.credit), BigInt(0));
  const fee = protocolFee(credit);
  let charge = credit + fee;
  if (charge > budget) charge = budget;
  const refund = winner ? budget - charge : budget;
  const ceiling = winner ? (B(winner.maxBill) < budget ? B(winner.maxBill) : budget) : budget;
  const awardRelease = winner ? budget - ceiling : BigInt(0);
  const now = Date.now();
  const fundTx = txHash();

  const job: Job = {
    id,
    createdAt: now,
    model: d.model,
    windowH: d.windowH,
    budget: budget.toString(),
    fileName: batch.fileName,
    digest: batch.digest,
    rows: batch.rows,
    ids: batch.ids,
    regions: d.regions,
    allowReplace: d.allowReplace,
    inputTokens: batch.inputTokens,
    maxOutputTokens: batch.maxOutputTokens,
    fundTx,
    offers,
    winner: winner?.id ?? null,
    replacement,
    parts,
    failedIds,
    credit: credit.toString(),
    fee: fee.toString(),
    charge: charge.toString(),
    refund: refund.toString(),
    awardRelease: awardRelease.toString(),
    // Booking now names the provider and locks its bond in the funding transaction (section 9).
    phase: bookNow ? "running" : "auction",
    challenge: null,
    closedEarly: false,
    mode: d.mode,
    bond: winner ? bondFor(ceiling).toString() : undefined,
  };

  setState((st) => ({
    ...st,
    usdg: (B(st.usdg) - budget).toString(),
    eth: +(st.eth - GAS_FUND).toFixed(6),
    jobs: [job, ...st.jobs],
    draft: { ...EMPTY_DRAFT, model: st.draft.model },
    ledger: [
      { id: hex(6), at: now, kind: "gas", amount: "0", eth: GAS_FUND, jobId: id, tx: fundTx, note: "Funding" },
      { id: hex(6), at: now, kind: "hold", amount: (-budget).toString(), jobId: id, tx: fundTx, note: bookNow ? "Quoted max locked" : "Budget locked" },
      ...st.ledger,
    ],
  }));
  return { ok: true, id };
}

// ---------- run progress and the buyer stop ----------

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** When the run begins: at award for an auction, at funding when booked now. */
export function startAt(j: Job) {
  return j.createdAt + (j.mode === "now" ? 0 : AUCTION_MS);
}

/** Share of the run's time used, 0 to 1. */
export function runTime(j: Job, now: number) {
  return j.phase === "running" ? clamp01((now - startAt(j)) / RUN_MS) : 0;
}

/** When results land: the normal end of the run, or a short packaging step after a stop. */
export function deliverAt(j: Job) {
  return j.stop ? j.stop.at + STOP_PACK_MS : startAt(j) + RUN_MS;
}

/** Rows the provider has finished. Leases go out in file order, so this is a prefix of the file. */
export function rowsDone(j: Job, now: number) {
  if (j.stop) return j.stop.row;
  if (j.phase === "delivered" || j.phase === "final") return j.rows;
  if (j.phase !== "running") return 0;
  return Math.floor(j.rows * clamp01((runTime(j, now) - QUEUE_SHARE) / (PACK_SHARE - QUEUE_SHARE)));
}

const failPos = new WeakMap<Job, number[]>();
/** Where each failed row sits in the file, ascending. Cached per job object. */
export function failedPositions(j: Job) {
  let pos = failPos.get(j);
  if (!pos) {
    const at = new Map(j.ids.map((id, i) => [id, i]));
    pos = j.failedIds.map((f) => at.get(f.id) ?? -1).sort((a, b) => a - b);
    failPos.set(j, pos);
  }
  return pos;
}

const before = (pos: number[], row: number) => pos.filter((k) => k < row).length;

/**
 * What a stop at `row` bills: only rows accepted before the cutoff, at the awarded rates.
 * A replacement that had not happened yet is blocked. A stop before any acceptance costs zero.
 */
export function stopBill(j: Job, row: number) {
  const pos = failedPositions(j);
  const failed = before(pos, row);
  const accepted = row - failed;
  const swapRow = j.replacement && j.replacement.atRow <= row ? j.replacement.atRow : null;
  const firstEnd = swapRow ?? row;
  const firstAccepted = firstEnd - before(pos, firstEnd);
  const keep = (p: Part | undefined, rows: number): Part | null => {
    if (!p || rows <= 0 || p.rows <= 0) return null;
    const share = Math.min(1, rows / p.rows);
    const inputTokens = Math.round(p.inputTokens * share);
    const outputTokens = Math.round(p.outputTokens * share);
    const credit = providerCredit(B(inputTokens), B(outputTokens), B(p.rateIn), B(p.rateOut));
    return { ...p, rows, inputTokens, outputTokens, credit: credit.toString() };
  };
  const parts = [keep(j.parts[0], firstAccepted), swapRow === null ? null : keep(j.parts[1], accepted - firstAccepted)].filter(
    (p): p is Part => p !== null,
  );
  const credit = parts.reduce((a, p) => a + B(p.credit), BigInt(0));
  const fee = protocolFee(credit);
  const budget = B(j.budget);
  const charge = credit + fee > budget ? budget : credit + fee;
  return {
    row,
    accepted,
    failed,
    notRun: j.rows - row,
    parts,
    replacement: swapRow === null ? null : j.replacement,
    credit,
    fee,
    charge,
    refund: budget - charge,
  };
}

/** Buyer stop: signs once, fixes the cutoff and bills only what finished before it. */
export function stopJob(id: string) {
  const s = getState();
  const j = s.jobs.find((x) => x.id === id);
  if (!j || j.phase !== "running" || j.stop) return;
  const now = Date.now();
  const row = rowsDone(j, now);
  if (row >= j.rows) return; // every row is done; nothing left to stop
  const bill = stopBill(j, row);
  const tx = txHash();
  const zero = bill.accepted === 0;
  const held = B(j.budget) - B(j.awardRelease ?? "0");
  const pos = new Map(j.ids.map((x, i) => [x, i]));
  const next: Job = {
    ...j,
    stop: { at: now, row, tx },
    failedIds: j.failedIds.filter((f) => (pos.get(f.id) ?? 0) < row),
    replacement: bill.replacement,
    parts: bill.parts,
    credit: bill.credit.toString(),
    fee: bill.fee.toString(),
    charge: bill.charge.toString(),
    refund: bill.refund.toString(),
    phase: zero ? "cancelled" : "running",
  };
  const rows: Entry[] = [{ id: hex(6), at: now, kind: "gas", amount: "0", eth: GAS_SIGN, jobId: id, tx, note: "Stopping" }];
  if (zero)
    rows.unshift({
      id: hex(6),
      at: now,
      kind: "refund",
      amount: held.toString(),
      jobId: id,
      tx,
      note: "Stopped, nothing accepted",
      stage: "settle",
    });
  setState((st) => ({
    ...st,
    usdg: (B(st.usdg) + (zero ? held : BigInt(0))).toString(),
    eth: +(st.eth - GAS_SIGN).toFixed(6),
    jobs: st.jobs.map((x) => (x.id === id ? next : x)),
    ledger: [...rows, ...st.ledger],
  }));
}

/** Moves jobs along the demo clock and writes the matching ledger rows. Safe to call often. */
export function advance(now = Date.now()) {
  const s = getState();
  if (!s.hydrated) return;
  let changed = false;
  let usdg = B(s.usdg);
  const ledger: Entry[] = [];
  const jobs = s.jobs.map((j) => {
    const t = now - j.createdAt;
    if (j.phase === "auction") {
      if (j.winner && t >= AUCTION_MS) {
        changed = true;
        const back = B(j.awardRelease ?? "0");
        if (back > BigInt(0)) {
          usdg += back;
          ledger.push({
            id: hex(6),
            at: j.createdAt + AUCTION_MS,
            kind: "refund",
            amount: back.toString(),
            jobId: j.id,
            tx: txHash(),
            note: "Above the ceiling, at award",
            stage: "award",
          });
        }
        return { ...j, phase: "running" as const };
      }
      if (!j.winner && t >= NO_AWARD_MS) {
        changed = true;
        usdg += B(j.budget);
        ledger.push({
          id: hex(6),
          at: j.createdAt + NO_AWARD_MS,
          kind: "refund",
          amount: j.budget,
          jobId: j.id,
          tx: txHash(),
          note: "No bid by T + 5:00",
        });
        return { ...j, phase: "no-award" as const };
      }
    }
    if (j.phase === "running" && now >= deliverAt(j)) {
      changed = true;
      const rest = B(j.refund) - B(j.awardRelease ?? "0");
      usdg += rest;
      const at = deliverAt(j);
      ledger.push(
        { id: hex(6), at, kind: "refund", amount: rest.toString(), jobId: j.id, tx: txHash(), note: "Unused, at settlement", stage: "settle" },
        {
          id: hex(6),
          at,
          kind: "charge",
          amount: (-B(j.charge)).toString(),
          jobId: j.id,
          tx: "",
          note: "Tokens used, held 24 h",
        },
      );
      return { ...j, phase: "delivered" as const };
    }
    if (j.phase === "delivered" && !j.challenge && now >= deliverAt(j) + CHALLENGE_MS) {
      changed = true;
      ledger.push(settledEntry(j, deliverAt(j) + CHALLENGE_MS));
      return { ...j, phase: "final" as const };
    }
    // Section 9: 72 hours after an unresolved challenge anyone may refund the buyer.
    if (j.phase === "delivered" && j.challenge && !j.ruling && now >= j.challenge.at + RULING_MS) {
      changed = true;
      const t = timeoutRefund(j, j.challenge.at + RULING_MS);
      usdg += t.back;
      ledger.push(...t.entries);
      return t.job;
    }
    return j;
  });
  if (!changed) return;
  setState((st) => ({ ...st, usdg: usdg.toString(), jobs, ledger: [...ledger.reverse(), ...st.ledger] }));
}

function settledEntry(j: Job, at: number): Entry {
  return {
    id: hex(6),
    at,
    kind: "settled",
    amount: "0",
    jobId: j.id,
    tx: txHash(),
    note: `${formatMicro(j.credit)} to provider, ${formatMicro(j.fee)} fee`,
  };
}

export function cancelJob(id: string) {
  const s = getState();
  const j = s.jobs.find((x) => x.id === id);
  // Whitepaper §9: the buyer may cancel only before bids close at T + 120 s.
  if (!j || j.phase !== "auction" || Date.now() - j.createdAt >= AUCTION_MS) return;
  const tx = txHash();
  setState((st) => ({
    ...st,
    usdg: (B(st.usdg) + B(j.budget)).toString(),
    eth: +(st.eth - GAS_SIGN).toFixed(6),
    jobs: st.jobs.map((x) => (x.id === id ? { ...x, phase: "cancelled" as const } : x)),
    ledger: [
      { id: hex(6), at: Date.now(), kind: "refund", amount: j.budget, jobId: id, tx, note: "Cancelled before award" },
      { id: hex(6), at: Date.now(), kind: "gas", amount: "0", eth: GAS_SIGN, jobId: id, tx, note: "Cancelling" },
      ...st.ledger,
    ],
  }));
}

export function fileChallenge(id: string, reason: string, rows: string) {
  setState((st) => ({
    ...st,
    jobs: st.jobs.map((x) => (x.id === id ? { ...x, challenge: { at: Date.now(), reason, rows } } : x)),
  }));
}

/** When the reviewers must have ruled; after this the held charge goes back to the buyer. */
export const rulingDueAt = (j: Job) => (j.challenge ? j.challenge.at + RULING_MS : 0);

const billOf = (j: Job) => ({ credit: j.credit, fee: j.fee, charge: j.charge });

/** No ruling in time: zero charge, the held charge comes back, bonds go back without a penalty. */
function timeoutRefund(j: Job, at: number) {
  const back = B(j.charge);
  const tx = txHash();
  const job: Job = {
    ...j,
    phase: "final",
    ruling: { at, kind: "timeout", tx, reason: "No ruling within 72 h. The held charge comes back.", before: billOf(j) },
    credit: "0",
    fee: "0",
    charge: "0",
    refund: j.budget,
  };
  // The reversal row zeroes the charge in the history; the refund row moves the money.
  const entries: Entry[] = [
    { id: hex(6), at, kind: "refund", amount: back.toString(), jobId: j.id, tx, note: "Charge back, no ruling in 72 h", stage: "ruling" },
    { id: hex(6), at, kind: "charge", amount: back.toString(), jobId: j.id, tx: "", note: "Reversed, no ruling" },
  ];
  return { job, entries, back };
}

/** Demo shortcut: 72 hours pass with no ruling. */
export function skipToTimeout(id: string) {
  const j = getState().jobs.find((x) => x.id === id);
  if (!j || j.phase !== "delivered" || !j.challenge || j.ruling) return;
  const t = timeoutRefund(j, Date.now());
  setState((st) => ({
    ...st,
    usdg: (B(st.usdg) + t.back).toString(),
    jobs: st.jobs.map((x) => (x.id === id ? t.job : x)),
    ledger: [...t.entries.reverse(), ...st.ledger],
  }));
}

/**
 * Demo shortcut: two of three reviewers rule now (section 10). Billed rows the buyer named
 * come off the bill at the same rates; anything else leaves the bill as proposed. A
 * correction can only lower the charge, so it never passes the ceiling.
 */
export function ruleChallenge(id: string) {
  const j = getState().jobs.find((x) => x.id === id);
  if (!j || j.phase !== "delivered" || !j.challenge || j.ruling) return;
  const at = Date.now();
  const tx = txHash();
  const end = j.stop ? j.stop.row : j.rows;
  const failed = new Set(j.failedIds.map((f) => f.id));
  const pos = new Map(j.ids.slice(0, end).map((x, i) => [x, i]));
  const named = [...new Set(j.challenge.rows.split(/[\s,;]+/).filter(Boolean))].filter((x) => pos.has(x) && !failed.has(x));
  const before = billOf(j);

  if (!named.length) {
    const next: Job = {
      ...j,
      phase: "final",
      ruling: { at, kind: "kept", tx, reason: "Receipts, leases and the manifest match the bill.", before },
    };
    setState((st) => ({
      ...st,
      jobs: st.jobs.map((x) => (x.id === id ? next : x)),
      ledger: [settledEntry(next, at), ...st.ledger],
    }));
    return;
  }

  // Which part billed each named row: the first provider before a replacement, the second after.
  const swapAt = j.replacement?.atRow ?? Infinity;
  const off = [0, 0];
  for (const x of named) off[pos.get(x)! < swapAt ? 0 : 1]++;
  const parts = j.parts.map((p, i) => {
    const rows = Math.max(0, p.rows - off[i]);
    const share = p.rows ? rows / p.rows : 0;
    const inputTokens = Math.round(p.inputTokens * share);
    const outputTokens = Math.round(p.outputTokens * share);
    return { ...p, rows, inputTokens, outputTokens, credit: providerCredit(B(inputTokens), B(outputTokens), B(p.rateIn), B(p.rateOut)).toString() };
  });
  const credit = parts.reduce((a, p) => a + B(p.credit), BigInt(0));
  const fee = protocolFee(credit);
  const charge = credit + fee < B(j.charge) ? credit + fee : B(j.charge);
  const back = B(j.charge) - charge;
  const next: Job = {
    ...j,
    phase: "final",
    parts,
    credit: credit.toString(),
    fee: fee.toString(),
    charge: charge.toString(),
    refund: (B(j.refund) + back).toString(),
    ruling: {
      at,
      kind: "corrected",
      tx,
      reason: `${named.length} ${named.length === 1 ? "row" : "rows"} taken off the bill at the same rates.`,
      removedRows: named.length,
      before,
    },
  };
  setState((st) => ({
    ...st,
    usdg: (B(st.usdg) + back).toString(),
    jobs: st.jobs.map((x) => (x.id === id ? next : x)),
    ledger: [
      settledEntry(next, at),
      { id: hex(6), at, kind: "charge", amount: back.toString(), jobId: id, tx: "", note: "Corrected by review" },
      { id: hex(6), at, kind: "refund", amount: back.toString(), jobId: id, tx, note: "Correction from review", stage: "ruling" },
      ...st.ledger,
    ],
  }));
}

/** Demo shortcut: ends the 24 hour challenge window now. */
export function endChallengeWindow(id: string) {
  const s = getState();
  const j = s.jobs.find((x) => x.id === id);
  if (!j || j.phase !== "delivered" || j.challenge) return;
  setState((st) => ({
    ...st,
    jobs: st.jobs.map((x) => (x.id === id ? { ...x, phase: "final" as const, closedEarly: true } : x)),
    ledger: [settledEntry(j, Date.now()), ...st.ledger],
  }));
}

export function addPolicy(p: Omit<Policy, "id" | "createdAt" | "revoked" | "tx">) {
  const tx = txHash();
  setState((st) => ({
    ...st,
    eth: +(st.eth - GAS_SIGN).toFixed(6),
    policies: [{ ...p, id: `pol_${hex(3)}`, createdAt: Date.now(), revoked: false, tx }, ...st.policies],
    ledger: [
      { id: hex(6), at: Date.now(), kind: "policy", amount: "0", eth: GAS_SIGN, tx, note: `Policy for ${p.agent}` },
      ...st.ledger,
    ],
  }));
}

/** Revoking blocks new actions; jobs the agent already funded keep running. */
export function revokePolicy(id: string) {
  const p = state.policies.find((x) => x.id === id);
  if (!p || p.revoked) return;
  const tx = txHash();
  setState((st) => ({
    ...st,
    eth: +(st.eth - GAS_SIGN).toFixed(6),
    policies: st.policies.map((x) => (x.id === id ? { ...x, revoked: true, revokedAt: Date.now() } : x)),
    ledger: [
      { id: hex(6), at: Date.now(), kind: "policy", amount: "0", eth: GAS_SIGN, tx, note: `Revoked ${p.agent}` },
      ...st.ledger,
    ],
  }));
}

// ---------- formatting ----------

export function parseMicro(input: string): bigint | null {
  const v = input.trim();
  if (!/^\d+(\.\d{0,6})?$/.test(v)) return null;
  const [w, f = ""] = v.split(".");
  return B(w) * B(1_000_000) + B(f.padEnd(6, "0"));
}

export function formatMicro(micro: string | bigint) {
  const m = B(micro);
  const neg = m < BigInt(0);
  const a = neg ? -m : m;
  const whole = (a / B(1_000_000)).toLocaleString("en-US");
  const frac = (a % B(1_000_000)).toString().padStart(6, "0");
  return `${neg ? "-" : ""}${whole}.${frac}`;
}

export function signedMicro(micro: string) {
  const m = B(micro);
  return m > BigInt(0) ? `+${formatMicro(m)}` : formatMicro(m);
}

export function protoClock(ms: number) {
  const sec = Math.max(0, Math.floor((ms * SPEED) / 1000));
  return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
}

export function minutesLabel(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

export function jobStatus(j: Job, now: number) {
  switch (j.phase) {
    case "auction":
      return now - j.createdAt < AUCTION_MS ? "Bidding" : "Waiting for an award";
    case "running":
      return j.stop ? "Packaging" : "Running";
    case "delivered":
      return j.challenge ? "Challenged" : "Delivered";
    case "final":
      return j.ruling?.kind === "timeout" ? "Refunded, no ruling" : "Settled";
    case "no-award":
      return "Refunded, no bid";
    case "cancelled":
      return j.stop ? "Stopped" : "Cancelled";
  }
}

/** The whole state. Its reference only changes when something changes, so it is safe for useSyncExternalStore. */
export function useAppState() {
  return useSyncExternalStore(subscribe, getState, () => INITIAL);
}
