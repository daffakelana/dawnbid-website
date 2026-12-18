"use client";

// Prototype state for the buyer app. Everything lives in this browser's
// localStorage: wallet session, balances, the batch draft, jobs and the ledger.
// Money is kept as micro-USDG strings so it survives JSON.

import { useSyncExternalStore } from "react";
import { PILOT_JOB_LIMIT, type WindowH, providerCredit, protocolFee } from "./dawnbid";
import { getModel, WINDOW_FACTOR } from "./models";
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

export const START_USDG = "24500000";
export const START_ETH = 0.0042;
const GAS_FUND = 0.000041;
const GAS_SIGN = 0.000012;

export type Region = "US" | "EU" | "APAC";
export const REGIONS: Region[] = ["US", "EU", "APAC"];

export type Draft = {
  batch: ParsedBatch | null;
  source: "file" | "example" | "editor" | "retry" | null;
  model: string;
  budget: string; // as typed
  windowH: WindowH;
  regions: Region[];
  allowReplace: boolean;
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
  refund: string;
  phase: "auction" | "running" | "delivered" | "no-award" | "cancelled" | "final";
  challenge: { at: number; reason: string; rows: string } | null;
  closedEarly: boolean; // challenge window ended with the demo button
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
};

export type Policy = {
  id: string;
  agent: string;
  perJob: string;
  perDay: string;
  models: string[];
  expiresAt: number;
  createdAt: number;
  revoked: boolean;
};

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
  allowReplace: true,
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

export function openHolds(s: State) {
  return s.jobs
    .filter((j) => j.phase === "auction" || j.phase === "running")
    .reduce((acc, j) => acc + B(j.budget), BigInt(0));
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
        note: "Demo USDG added to this wallet",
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

const POOLS: { name: string; region: Region }[] = [
  { name: "Provider A", region: "US" },
  { name: "Provider B", region: "EU" },
  { name: "Provider C", region: "APAC" },
  { name: "Provider D", region: "US" },
  { name: "Provider E", region: "EU" },
];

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
  const count = Math.max(2, Math.min(5, m.providersReady));
  const pools = [...POOLS].sort(() => r() - 0.5).slice(0, count);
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
  const budget = parseMicro(d.budget);
  if (budget === null || budget <= BigInt(0)) return { ok: false, error: "Enter a budget." };
  if (budget > PILOT_JOB_LIMIT) return { ok: false, error: "The pilot allows up to 25 USDG per job." };
  if (budget > B(s.usdg)) return { ok: false, error: "Not enough USDG in the wallet for this budget." };
  if (openHolds(s) + budget > OPEN_HOLD_LIMIT)
    return { ok: false, error: "This would pass the pilot limit of 1,000 USDG in open holds." };
  if (s.eth < GAS_FUND) return { ok: false, error: "Not enough ETH for network gas." };

  const id = `job_${hex(4)}`;
  const batch = d.batch;
  const offers = buildOffers(id, d.model, d.windowH, budget, d.regions, batch.inputTokens, batch.maxOutputTokens);
  const ranked = rankOffers(offers);
  const winner = ranked[0] ?? null;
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
    const backup = ranked[1];
    const swap = d.allowReplace && backup && r() < 0.35;
    const split = swap ? 0.3 + r() * 0.3 : 1;
    const pieces: [OfferRec, number][] = swap ? [[winner, split], [backup!, 1 - split]] : [[winner, 1]];
    for (const [o, share] of pieces) {
      const u = usageFor(Math.round(okRows * share), batch.inputTokens * okShare, batch.maxOutputTokens * okShare * outRatio, share);
      parts.push({
        provider: o.provider,
        rateIn: o.rateIn,
        rateOut: o.rateOut,
        ...u,
        credit: providerCredit(B(u.inputTokens), B(u.outputTokens), B(o.rateIn), B(o.rateOut)).toString(),
      });
    }
    if (swap) replacement = { atRow: Math.round(batch.rows * split), from: winner.provider, to: backup!.provider };
  }
  const credit = parts.reduce((a, p) => a + B(p.credit), BigInt(0));
  const fee = protocolFee(credit);
  let charge = credit + fee;
  if (charge > budget) charge = budget;
  const refund = winner ? budget - charge : budget;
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
    phase: "auction",
    challenge: null,
    closedEarly: false,
  };

  setState((st) => ({
    ...st,
    usdg: (B(st.usdg) - budget).toString(),
    eth: +(st.eth - GAS_FUND).toFixed(6),
    jobs: [job, ...st.jobs],
    draft: { ...EMPTY_DRAFT, model: st.draft.model },
    ledger: [
      { id: hex(6), at: now, kind: "gas", amount: "0", eth: GAS_FUND, jobId: id, tx: fundTx, note: "Network gas for funding" },
      { id: hex(6), at: now, kind: "hold", amount: (-budget).toString(), jobId: id, tx: fundTx, note: "Budget locked in escrow" },
      ...st.ledger,
    ],
  }));
  return { ok: true, id };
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
          note: "No eligible bid by T + 5:00, full refund",
        });
        return { ...j, phase: "no-award" as const };
      }
    }
    if (j.phase === "running" && t >= AUCTION_MS + RUN_MS) {
      changed = true;
      usdg += B(j.refund);
      const at = j.createdAt + AUCTION_MS + RUN_MS;
      ledger.push(
        { id: hex(6), at, kind: "refund", amount: j.refund, jobId: j.id, tx: txHash(), note: "Unused budget returned" },
        {
          id: hex(6),
          at,
          kind: "charge",
          amount: (-B(j.charge)).toString(),
          jobId: j.id,
          tx: "",
          note: "Charge for tokens used, held through the challenge window",
        },
      );
      return { ...j, phase: "delivered" as const };
    }
    if (j.phase === "delivered" && !j.challenge && t >= AUCTION_MS + RUN_MS + CHALLENGE_MS) {
      changed = true;
      ledger.push(settledEntry(j, j.createdAt + AUCTION_MS + RUN_MS + CHALLENGE_MS));
      return { ...j, phase: "final" as const };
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
    note: `Paid ${formatMicro(j.credit)} to the provider and ${formatMicro(j.fee)} protocol fee`,
  };
}

export function cancelJob(id: string) {
  const s = getState();
  const j = s.jobs.find((x) => x.id === id);
  if (!j || j.phase !== "auction") return;
  const tx = txHash();
  setState((st) => ({
    ...st,
    usdg: (B(st.usdg) + B(j.budget)).toString(),
    eth: +(st.eth - GAS_SIGN).toFixed(6),
    jobs: st.jobs.map((x) => (x.id === id ? { ...x, phase: "cancelled" as const } : x)),
    ledger: [
      { id: hex(6), at: Date.now(), kind: "refund", amount: j.budget, jobId: id, tx, note: "Cancelled before award, full refund" },
      { id: hex(6), at: Date.now(), kind: "gas", amount: "0", eth: GAS_SIGN, jobId: id, tx, note: "Network gas for cancelling" },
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

export function addPolicy(p: Omit<Policy, "id" | "createdAt" | "revoked">) {
  const tx = txHash();
  setState((st) => ({
    ...st,
    eth: +(st.eth - GAS_SIGN).toFixed(6),
    policies: [{ ...p, id: `pol_${hex(3)}`, createdAt: Date.now(), revoked: false }, ...st.policies],
    ledger: [
      { id: hex(6), at: Date.now(), kind: "policy", amount: "0", eth: GAS_SIGN, tx, note: `Spending policy for ${p.agent}` },
      ...st.ledger,
    ],
  }));
}

export function revokePolicy(id: string) {
  setState((st) => ({ ...st, policies: st.policies.map((p) => (p.id === id ? { ...p, revoked: true } : p)) }));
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
      return "Running";
    case "delivered":
      return j.challenge ? "Challenged" : "Delivered";
    case "final":
      return "Settled";
    case "no-award":
      return "Refunded, no bid";
    case "cancelled":
      return "Cancelled";
  }
}

/** The whole state. Its reference only changes when something changes, so it is safe for useSyncExternalStore. */
export function useAppState() {
  return useSyncExternalStore(subscribe, getState, () => INITIAL);
}
