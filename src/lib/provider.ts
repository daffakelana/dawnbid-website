"use client";

// Prototype state for the supplier (GPU provider) side. It lives in this
// browser's localStorage under its own key, next to the buyer store.
// Money is integer micro-USDG kept as numbers (all values stay far below 2^53).
// Rules come from the whitepaper: §4 onboarding, §6 auctions, §7 leases,
// §8 metering, §10 bonds and disputes, §17 the public record.

import { useSyncExternalStore } from "react";
import { type WindowH, providerCredit, protocolFee } from "./dawnbid";
import { getModel, WINDOW_FACTOR } from "./models";
import { hex, rng, type Region } from "./store";

export const PROVIDER_KEY = "dawnbid-provider-v1";
export const PROVIDER_ADDRESS = "0x51c08d2e7b4a96f3c1e0d5a8b7f6e4d3c2b1a0f9";

const S_ = 1000;
const M_ = 60 * S_;
const H_ = 60 * M_;
const D_ = 24 * H_;

export const HEARTBEAT_MS = 15 * S_;
export const EXCLUDE_MS = 45 * S_;
export const PROBE_MS = 5 * M_;
export const AUCTION_MS = 120 * S_; // closes at T + 120 s
export const AWARD_MS = 300 * S_; // award by T + 300 s
export const AUCTION_EVERY_MS = 40 * S_; // a new example auction opens this often
export const LEASE_MS = 90 * S_;
export const RENEW_MS = 30 * S_;
export const CHUNK_ROWS = 64;
export const CHALLENGE_MS = 24 * H_;
export const REVIEW_MS = 72 * H_;
export const RECENT_MS = 10 * M_;
export const BOND_BPS = 1000; // 10% of the winning ceiling

// ---------- money ----------

const big = (n: number) => BigInt(Math.round(n));

/** Provider credit = floor((I * a + O * b) / 1,000,000). */
export function creditFor(input: number, output: number, rateIn: number, rateOut: number) {
  return Number(providerCredit(big(input), big(output), big(rateIn), big(rateOut)));
}

export function feeFor(credit: number) {
  return Number(protocolFee(big(credit)));
}

/** Fee-inclusive maximum: every input token plus every row's max_tokens. */
export function maxBillFor(input: number, maxOutput: number, rateIn: number, rateOut: number) {
  const c = creditFor(input, maxOutput, rateIn, rateOut);
  return c + feeFor(c);
}

/** 10% of the winning ceiling, rounded up. */
export function bondFor(ceiling: number) {
  return Math.ceil((ceiling * BOND_BPS) / 10_000);
}

/** Micro-USDG number as the string the kit's <Usdg> takes. */
export const usd = (micro: number) => String(Math.round(micro));

/** A rate in micro-USDG per 1M tokens as "0.50" or "0.455". */
export function rateText(micro: number) {
  const s = (micro / 1_000_000).toFixed(6).replace(/0+$/, "");
  const [w, f = ""] = s.split(".");
  return `${w}.${f.padEnd(2, "0")}`;
}

export const fmtUsdg = (micro: number) => (micro / 1_000_000).toFixed(6);

// ---------- time ----------

export function span(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 48) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d}d ${h % 24}h` : `${d}d`;
}

export function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export const ago = (t: number, now: number) => (now - t < 5 * S_ ? "just now" : `${span(now - t)} ago`);

const fmtDay = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});
const fmtTime = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC" });

export const utcDay = (t: number) => `${fmtDay.format(t)} UTC`;
export const utcTime = (t: number) => `${fmtTime.format(t)} UTC`;

// ---------- types ----------

export type Stage = "draft" | "applied" | "token" | "connected" | "benchmarking" | "review" | "approved";
export type Precision = "BF16" | "FP8";

export type Bench = { version: string; ttftMs: number; tps: number; errorPct: number; at: number };

export type Pool = {
  id: string;
  name: string;
  region: Region;
  hardware: string;
  modelId: string;
  runtime: string;
  precision: Precision;
  throughput: number; // output tokens per second, sustained
  slots: number;
  retention: string;
  contact: string;
  stage: Stage;
  createdAt: number;
  stageAt: number;
  token: string | null; // one-time enrollment token until the runner spends it
  credential: string | null; // revocable machine credential
  credentialAt: number | null;
  silentSince: number | null; // heartbeats stopped at this time
  restartAt: number | null;
  bench: Bench | null;
};

export type Offer = {
  id: string;
  poolId: string;
  rateIn: number; // micro-USDG per 1M input tokens
  rateOut: number;
  fromH: number; // usable UTC interval [fromH, toH)
  toH: number;
  minRows: number;
  tiers: WindowH[];
  slots: number;
  expiresAt: number;
  paused: boolean;
  revision: number;
  updatedAt: number;
};

export type Bid = {
  auctionId: string;
  kind: "bid" | "withdraw";
  poolId: string;
  rateIn: number;
  rateOut: number;
  seq: number;
  digest: string;
  at: number;
};

export type Lease = {
  id: string;
  jobId: string;
  auctionId: string | null;
  poolId: string;
  modelId: string;
  rows: number;
  inputTokens: number;
  maxOutput: number;
  actualOutput: number;
  rateIn: number;
  rateOut: number;
  ceiling: number;
  bond: number;
  awardedAt: number;
  deadline: number;
  base: number; // rows accepted at markAt
  markAt: number;
  rate: number; // rows per second after markAt
  slots: number;
  version: number;
};

export type Outcome = "won" | "lost" | "excluded" | "withdrawn";

export type Result = {
  auctionId: string;
  k: number;
  at: number;
  outcome: Outcome;
  code: string | null;
  reason: string | null;
  source: "manual" | "offer" | null;
  mine: number | null; // my max bill
  winning: number | null; // published winning price
  qualified: number; // published qualified count
  receipt: string | null; // signed inclusion receipt
};

export type Dispute = {
  id: string;
  leaseId: string;
  reason: string;
  openedAt: number;
  votes: number;
  evidence: { at: number; digest: string; note: string }[];
};

export type Move = { id: string; kind: "deposit" | "withdraw" | "payout"; amount: number; at: number; tx: string };

export type Missed = { jobId: string; poolId: string; at: number; what: string; rowsDone: number; rows: number; bond: string };

export type ProviderState = {
  hydrated: boolean;
  loadError: boolean;
  seededAt: number;
  walletUsdg: number;
  bondTotal: number;
  pools: Pool[];
  offers: Offer[];
  bids: Bid[];
  leases: Lease[];
  results: Result[];
  claimed: string[];
  disputes: Dispute[];
  moves: Move[];
  missed: Missed[];
  seq: number;
  syncedK: number;
};

const EMPTY: ProviderState = {
  hydrated: false,
  loadError: false,
  seededAt: 0,
  walletUsdg: 0,
  bondTotal: 0,
  pools: [],
  offers: [],
  bids: [],
  leases: [],
  results: [],
  claimed: [],
  disputes: [],
  moves: [],
  missed: [],
  seq: 0,
  syncedK: 0,
};

// ---------- example data ----------

const tx = () => `0x${hex(32)}`;

type LeaseSeed = Omit<Lease, "ceiling" | "bond" | "version" | "slots"> & { slots?: number; version?: number };

function lease(p: LeaseSeed): Lease {
  const ceiling = maxBillFor(p.inputTokens, p.maxOutput, p.rateIn, p.rateOut);
  return { ...p, ceiling, bond: bondFor(ceiling), slots: p.slots ?? 1, version: p.version ?? 1 };
}

/** A lease that finished at `finish`, worked at a steady pace for `hours`. */
function doneLease(p: Omit<LeaseSeed, "base" | "markAt" | "rate"> & { finish: number; hours: number }): Lease {
  const { finish, hours, ...rest } = p;
  const secs = hours * 3600;
  return lease({ ...rest, base: 0, markAt: finish - secs * 1000, rate: rest.rows / secs, version: Math.ceil(rest.rows / CHUNK_ROWS) });
}

export function exampleState(S: number): ProviderState {
  const pools: Pool[] = [
    {
      id: "pool_a",
      name: "Rack A",
      region: "US",
      hardware: "8 × H100 80GB",
      modelId: "llama-3.1-8b",
      runtime: "vLLM 0.6",
      precision: "BF16",
      throughput: 2400,
      slots: 8,
      retention: "delete-24h",
      contact: "ops@example.com",
      stage: "approved",
      createdAt: S - 9 * D_,
      stageAt: S - 9 * D_,
      token: null,
      credential: `mc_${hex(12)}`,
      credentialAt: S - 9 * D_,
      silentSince: null,
      restartAt: null,
      bench: { version: "bench 1.2", ttftMs: 380, tps: 2400, errorPct: 0.1, at: S - 9 * D_ },
    },
    {
      id: "pool_b",
      name: "Rack B",
      region: "APAC",
      hardware: "4 × L40S 48GB",
      modelId: "qwen2.5-7b",
      runtime: "vLLM 0.6",
      precision: "FP8",
      throughput: 1600,
      slots: 4,
      retention: "delete-24h",
      contact: "ops@example.com",
      stage: "approved",
      createdAt: S - 6 * D_,
      stageAt: S - 6 * D_,
      token: null,
      credential: `mc_${hex(12)}`,
      credentialAt: S - 6 * D_,
      silentSince: S - 75 * S_,
      restartAt: null,
      bench: { version: "bench 1.2", ttftMs: 450, tps: 1600, errorPct: 0.3, at: S - 6 * D_ },
    },
  ];

  const offers: Offer[] = [
    {
      id: "off_a",
      poolId: "pool_a",
      rateIn: 500_000,
      rateOut: 1_000_000,
      fromH: 0,
      toH: 24,
      minRows: 100,
      tiers: [1, 6, 12, 24, 48, 72],
      slots: 6,
      expiresAt: S + 5 * D_,
      paused: false,
      revision: 3,
      updatedAt: S - 2 * D_,
    },
    {
      id: "off_b",
      poolId: "pool_b",
      rateIn: 420_000,
      rateOut: 900_000,
      fromH: 0,
      toH: 24,
      minRows: 200,
      tiers: [6, 12, 24, 48],
      slots: 3,
      expiresAt: S + 48 * M_,
      paused: false,
      revision: 1,
      updatedAt: S - 6 * D_,
    },
  ];

  const leases: Lease[] = [
    // Running, falls behind its deadline unless it gets another slot.
    lease({
      id: "lease_8f21",
      jobId: "job_8f21",
      auctionId: null,
      poolId: "pool_a",
      modelId: "llama-3.1-8b",
      rows: 6000,
      inputTokens: 1_920_000,
      maxOutput: 768_000,
      actualOutput: 230_400,
      rateIn: 500_000,
      rateOut: 1_000_000,
      awardedAt: S - 22 * M_,
      deadline: S + 28 * M_,
      base: 0,
      markAt: S - 21 * M_,
      rate: 1.5,
      version: 30,
    }),
    lease({
      id: "lease_2c07",
      jobId: "job_2c07",
      auctionId: null,
      poolId: "pool_a",
      modelId: "llama-3.1-8b",
      rows: 2500,
      inputTokens: 700_000,
      maxOutput: 640_000,
      actualOutput: 160_000,
      rateIn: 500_000,
      rateOut: 1_000_000,
      awardedAt: S - 8 * M_,
      deadline: S + 6 * H_,
      base: 0,
      markAt: S - 7 * M_,
      rate: 2,
      version: 13,
    }),
    // Delivered, inside the 24 h challenge window.
    doneLease({
      id: "lease_b913",
      jobId: "job_b913",
      auctionId: null,
      poolId: "pool_b",
      modelId: "qwen2.5-7b",
      rows: 1200,
      inputTokens: 360_000,
      maxOutput: 153_600,
      actualOutput: 61_000,
      rateIn: 420_000,
      rateOut: 900_000,
      awardedAt: S - 4 * H_,
      deadline: S + 2 * H_,
      finish: S - 3 * H_,
      hours: 0.6,
    }),
    // The whitepaper's worked example: settled, ready to claim.
    doneLease({
      id: "lease_71",
      jobId: "job_71",
      auctionId: null,
      poolId: "pool_a",
      modelId: "llama-3.1-8b",
      rows: 10_000,
      inputTokens: 2_000_000,
      maxOutput: 500_000,
      actualOutput: 100_000,
      rateIn: 500_000,
      rateOut: 1_000_000,
      awardedAt: S - 34 * H_,
      deadline: S - 28 * H_,
      finish: S - 30 * H_,
      hours: 3.5,
    }),
    doneLease({
      id: "lease_e5b0",
      jobId: "job_e5b0",
      auctionId: null,
      poolId: "pool_a",
      modelId: "llama-3.1-8b",
      rows: 4000,
      inputTokens: 1_200_000,
      maxOutput: 512_000,
      actualOutput: 180_000,
      rateIn: 500_000,
      rateOut: 1_000_000,
      awardedAt: S - 52 * H_,
      deadline: S - 40 * H_,
      finish: S - 50 * H_,
      hours: 1.5,
    }),
    // Delivered, then challenged by the buyer: payout and bond held.
    doneLease({
      id: "lease_3a0e",
      jobId: "job_3a0e",
      auctionId: null,
      poolId: "pool_b",
      modelId: "qwen2.5-7b",
      rows: 3000,
      inputTokens: 900_000,
      maxOutput: 384_000,
      actualOutput: 120_000,
      rateIn: 420_000,
      rateOut: 900_000,
      awardedAt: S - 23 * H_,
      deadline: S - 12 * H_,
      finish: S - 20 * H_,
      hours: 1.2,
    }),
    // Older work, already paid out.
    doneLease({
      id: "lease_c4f2",
      jobId: "job_c4f2",
      auctionId: null,
      poolId: "pool_a",
      modelId: "llama-3.1-8b",
      rows: 8000,
      inputTokens: 2_400_000,
      maxOutput: 1_024_000,
      actualOutput: 410_000,
      rateIn: 520_000,
      rateOut: 1_050_000,
      awardedAt: S - 6 * D_,
      deadline: S - 5 * D_,
      finish: S - 5 * D_ - 4 * H_,
      hours: 2.5,
    }),
    doneLease({
      id: "lease_91ab",
      jobId: "job_91ab",
      auctionId: null,
      poolId: "pool_b",
      modelId: "qwen2.5-7b",
      rows: 2000,
      inputTokens: 640_000,
      maxOutput: 256_000,
      actualOutput: 98_000,
      rateIn: 420_000,
      rateOut: 900_000,
      awardedAt: S - 8 * D_,
      deadline: S - 7 * D_,
      finish: S - 7 * D_ - 6 * H_,
      hours: 1,
    }),
  ];

  const paid = leases
    .filter((l) => l.id === "lease_c4f2" || l.id === "lease_91ab")
    .reduce((acc, l) => acc + creditFor(l.inputTokens, l.actualOutput, l.rateIn, l.rateOut), 0);

  return {
    hydrated: true,
    loadError: false,
    seededAt: S,
    walletUsdg: 4_250_000,
    bondTotal: 1_500_000,
    pools,
    offers,
    bids: [],
    leases,
    results: [],
    claimed: ["lease_c4f2", "lease_91ab"],
    disputes: [{ id: "case_0412", leaseId: "lease_3a0e", reason: "Missing rows", openedAt: S - 10 * H_, votes: 1, evidence: [] }],
    moves: [
      { id: "mv_1", kind: "deposit", amount: 1_500_000, at: S - 9 * D_, tx: tx() },
      { id: "mv_2", kind: "payout", amount: paid, at: S - 4 * D_, tx: tx() },
    ],
    missed: [
      {
        jobId: "job_5c1d",
        poolId: "pool_b",
        at: S - 2 * D_,
        what: "Handed off, probe failed",
        rowsDone: 1280,
        rows: 4000,
        bond: "Returned",
      },
    ],
    seq: 40,
    // Close the example auctions of the last ten minutes on the first pass.
    syncedK: Math.floor((S - RECENT_MS - AUCTION_MS) / AUCTION_EVERY_MS),
  };
}

function emptyState(S: number): ProviderState {
  return {
    ...EMPTY,
    hydrated: true,
    seededAt: S,
    walletUsdg: 4_250_000,
    syncedK: Math.floor((S - AUCTION_MS) / AUCTION_EVERY_MS),
  };
}

// ---------- store plumbing ----------

let state: ProviderState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(PROVIDER_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<ProviderState>;
      if (!Array.isArray(saved.pools) || !Array.isArray(saved.leases)) throw new Error("bad shape");
      state = { ...EMPTY, ...saved, hydrated: true, loadError: false };
    } else {
      state = exampleState(Date.now());
    }
  } catch {
    state = { ...exampleState(Date.now()), loadError: true };
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== PROVIDER_KEY) return;
    loaded = false;
    load();
    emit();
  });
}

function persist() {
  try {
    const { hydrated: _h, loadError: _e, ...rest } = state;
    void _h;
    void _e;
    localStorage.setItem(PROVIDER_KEY, JSON.stringify(rest));
  } catch {
    // Storage full or blocked: the screens keep working for this visit.
  }
}

function emit() {
  listeners.forEach((l) => l());
}

function set(fn: (s: ProviderState) => ProviderState) {
  load();
  const next = fn(state);
  if (next === state) return;
  state = next;
  persist();
  emit();
}

export function getProvider() {
  load();
  return state;
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useProvider() {
  return useSyncExternalStore(subscribe, getProvider, () => EMPTY);
}

export function resetProviderExample() {
  set(() => exampleState(Date.now()));
}

export function startProviderEmpty() {
  set(() => emptyState(Date.now()));
}

export function dismissLoadError() {
  set((s) => ({ ...s, loadError: false }));
}

// ---------- pools: health and probes ----------

export function poolOf(s: ProviderState, id: string) {
  return s.pools.find((p) => p.id === id);
}

export function isSilent(p: Pool, t: number) {
  return p.silentSince !== null && p.silentSince <= t;
}

/** Age of the last heartbeat. A live runner beats every 15 s. */
export function heartbeatAge(p: Pool, t: number) {
  if (p.silentSince !== null && p.silentSince <= t) return t - p.silentSince + ((p.silentSince - p.createdAt) % HEARTBEAT_MS);
  return Math.max(0, (t - p.createdAt) % HEARTBEAT_MS);
}

export type Probe = { at: number; ok: boolean; ttftMs: number | null; note: string };

function probeAt(p: Pool, at: number, kind: string): Probe {
  if (isSilent(p, at)) return { at, ok: false, ttftMs: null, note: `${kind}. No response within 10 s.` };
  const r = rng(`${p.id}-${at}`);
  const base = p.bench?.ttftMs ?? 400;
  return { at, ok: true, ttftMs: Math.round(base * (0.85 + r() * 0.4)), note: kind };
}

/** Readiness probes: at enrollment, every five minutes, and after a restart. */
export function probes(p: Pool, t: number, count = 8): Probe[] {
  if (p.stage !== "approved") return [];
  const out: Probe[] = [];
  let at = Math.floor(t / PROBE_MS) * PROBE_MS;
  while (out.length < count && at > p.stageAt) {
    out.push(probeAt(p, at, "Scheduled"));
    at -= PROBE_MS;
  }
  if (p.restartAt && p.restartAt <= t) out.push(probeAt(p, p.restartAt, "After restart"));
  if (p.stageAt <= t) out.push(probeAt(p, p.stageAt, "At enrollment"));
  return out.sort((a, b) => b.at - a.at).slice(0, count);
}

export function lastProbe(p: Pool, t: number) {
  return probes(p, t, 1)[0] ?? null;
}

export type Tone = "good" | "warn" | "bad" | "neutral";
export type Health = { ready: boolean; word: string; tone: Tone; detail: string };

export function poolHealth(p: Pool, t: number): Health {
  if (p.stage !== "approved") return { ready: false, word: "In setup", tone: "neutral", detail: "Finish setup first." };
  const age = heartbeatAge(p, t);
  if (isSilent(p, t) && age >= EXCLUDE_MS)
    return { ready: false, word: "Excluded", tone: "bad", detail: `No heartbeat for ${span(age)}.` };
  const probe = lastProbe(p, t);
  if (probe && !probe.ok) return { ready: false, word: "Probe failed", tone: "bad", detail: "Blocked until a probe passes." };
  if (isSilent(p, t)) return { ready: true, word: "Late", tone: "warn", detail: `No heartbeat for ${span(age)}.` };
  return { ready: true, word: "Ready", tone: "good", detail: `Heartbeat ${span(age)} ago.` };
}

// ---------- leases ----------

export function rowsDone(l: Lease, t: number, pool?: Pool) {
  let until = t;
  if (pool && pool.silentSince !== null && pool.silentSince < t) until = Math.max(l.markAt, pool.silentSince);
  return Math.min(l.rows, Math.floor(l.base + (l.rate * Math.max(0, until - l.markAt)) / 1000));
}

export function finishAt(l: Lease) {
  return l.markAt + ((l.rows - l.base) / l.rate) * 1000;
}

export type LeasePhase = "running" | "challenge" | "disputed" | "settled" | "paid";

export function leasePhase(s: ProviderState, l: Lease, t: number): LeasePhase {
  const pool = poolOf(s, l.poolId);
  if (rowsDone(l, t, pool) < l.rows) return "running";
  if (s.disputes.some((d) => d.leaseId === l.id)) return "disputed";
  if (s.claimed.includes(l.id)) return "paid";
  if (finishAt(l) + CHALLENGE_MS > t) return "challenge";
  return "settled";
}

/** Projected finish. A runner with no heartbeat is not moving. */
export function projectedFinish(s: ProviderState, l: Lease, t: number) {
  const pool = poolOf(s, l.poolId);
  if (pool && isSilent(pool, t)) return Infinity;
  return finishAt(l);
}

export function atRisk(s: ProviderState, l: Lease, t: number) {
  return leasePhase(s, l, t) === "running" && projectedFinish(s, l, t) > l.deadline;
}

export function leaseCredit(l: Lease) {
  return creditFor(l.inputTokens, l.actualOutput, l.rateIn, l.rateOut);
}

export function leaseMaxCredit(l: Lease) {
  return creditFor(l.inputTokens, l.maxOutput, l.rateIn, l.rateOut);
}

export function slotsInUse(s: ProviderState, poolId: string, t: number) {
  return s.leases
    .filter((l) => l.poolId === poolId && l.awardedAt <= t && leasePhase(s, l, t) === "running")
    .reduce((acc, l) => acc + l.slots, 0);
}

// ---------- bond and earnings ----------

/** Bonds of awards still running or inside the challenge window. */
export function lockedLeases(s: ProviderState, t: number) {
  return s.leases.filter((l) => {
    if (l.awardedAt > t) return false;
    const ph = leasePhase(s, l, t);
    return ph === "running" || ph === "challenge";
  });
}

export function bondLocked(s: ProviderState, t: number) {
  return lockedLeases(s, t).reduce((acc, l) => acc + l.bond, 0);
}

/** Bonds held by an open case: a pending penalty until the reviewers rule. */
export function bondPending(s: ProviderState) {
  return s.disputes.reduce((acc, d) => acc + (s.leases.find((l) => l.id === d.leaseId)?.bond ?? 0), 0);
}

export function bondFree(s: ProviderState, t: number) {
  return s.bondTotal - bondLocked(s, t) - bondPending(s);
}

export function earnings(s: ProviderState, t: number) {
  let claimable = 0;
  let challenge = 0;
  let held = 0;
  let running = 0;
  for (const l of s.leases) {
    const ph = leasePhase(s, l, t);
    if (ph === "settled") claimable += leaseCredit(l);
    else if (ph === "challenge") challenge += leaseCredit(l);
    else if (ph === "disputed") held += leaseCredit(l);
    else if (ph === "running") running += leaseMaxCredit(l);
  }
  const paid30 = s.moves.filter((m) => m.kind === "payout" && m.at > t - 30 * D_).reduce((a, m) => a + m.amount, 0);
  return { claimable, challenge, held, running, paid30 };
}

// ---------- auctions ----------

export type Auction = {
  id: string;
  k: number;
  opensAt: number;
  closesAt: number;
  awardBy: number;
  modelId: string;
  rows: number;
  inputTokens: number;
  maxTokens: number;
  maxOutput: number;
  windowH: WindowH;
  budget: number;
  regions: Region[] | null; // null: any approved region
  allowReplacement: boolean;
  // Hidden from bidders. After close only the winning price and the count are published.
  compBest: number | null;
  compCount: number;
};

const FEED_MODELS = ["llama-3.1-8b", "llama-3.1-8b", "llama-3.1-8b", "qwen2.5-7b", "qwen2.5-7b", "mistral-small", "llama-3.3-70b"];
const FEED_ROWS = [500, 1000, 2000, 2500, 4000, 6000, 10_000];
const FEED_MAXTOK = [64, 128, 128, 256, 512];

export function auctionAt(k: number): Auction {
  const r = rng(`auction-${k}`);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const model = getModel(pick(FEED_MODELS))!;
  const rows = pick(FEED_ROWS);
  const inputTokens = rows * (120 + Math.floor(r() * 280));
  const maxTokens = pick(FEED_MAXTOK);
  const maxOutput = rows * maxTokens;
  const windowH = pick(model.windows);
  const f = WINDOW_FACTOR[windowH];
  const market = maxBillFor(inputTokens, maxOutput, model.rateIn * f, model.rateOut * f);
  const budget = Math.ceil((market * (1.15 + r() * 0.45)) / 10_000) * 10_000;
  const regions = r() < 0.55 ? null : [pick(model.regions) as Region];
  const allowReplacement = r() < 0.7;
  const comp = Math.round(market * (0.84 + r() * 0.38));
  const compBest = comp <= budget ? comp : null;
  const compCount = compBest === null ? 0 : 1 + Math.floor(r() * 4);
  const opensAt = k * AUCTION_EVERY_MS;
  return {
    id: `auc_${k.toString(36)}`,
    k,
    opensAt,
    closesAt: opensAt + AUCTION_MS,
    awardBy: opensAt + AWARD_MS,
    modelId: model.id,
    rows,
    inputTokens,
    maxTokens,
    maxOutput,
    windowH,
    budget,
    regions,
    allowReplacement,
    compBest,
    compCount,
  };
}

export function auctionById(id: string) {
  const k = parseInt(id.replace(/^auc_/, ""), 36);
  return Number.isFinite(k) ? auctionAt(k) : null;
}

export function openAuctions(t: number) {
  const last = Math.floor(t / AUCTION_EVERY_MS);
  const out: Auction[] = [];
  for (let k = last; k >= 0 && out.length < 6; k--) {
    const a = auctionAt(k);
    if (a.closesAt <= t) break;
    if (a.opensAt <= t) out.push(a);
  }
  return out.sort((a, b) => a.closesAt - b.closesAt);
}

export function latestBid(s: ProviderState, auctionId: string, at = Infinity) {
  let best: Bid | null = null;
  for (const b of s.bids) if (b.auctionId === auctionId && b.at <= at && (!best || b.seq > best.seq)) best = b;
  return best;
}

export type Plan =
  | { source: "manual"; bid: Bid; pool: Pool | null; offer: null; rateIn: number; rateOut: number }
  | { source: "offer"; bid: null; pool: Pool | null; offer: Offer; rateIn: number; rateOut: number }
  | { source: "withdrawn"; bid: Bid; pool: null; offer: null; rateIn: 0; rateOut: 0 };

/** What bids for me in this auction at time t: my latest manual revision, else a standing offer. */
export function planFor(s: ProviderState, a: Auction, t: number): Plan | null {
  const bid = latestBid(s, a.id, t);
  if (bid?.kind === "withdraw") return { source: "withdrawn", bid, pool: null, offer: null, rateIn: 0, rateOut: 0 };
  if (bid) return { source: "manual", bid, pool: poolOf(s, bid.poolId) ?? null, offer: null, rateIn: bid.rateIn, rateOut: bid.rateOut };
  const offers = s.offers
    .map((o) => ({ o, pool: poolOf(s, o.poolId) }))
    .filter((x) => x.pool?.modelId === a.modelId)
    .sort((x, y) => Number(x.o.paused) - Number(y.o.paused) || x.o.rateIn + x.o.rateOut - (y.o.rateIn + y.o.rateOut));
  const first = offers[0];
  if (!first) return null;
  return { source: "offer", bid: null, pool: first.pool ?? null, offer: first.o, rateIn: first.o.rateIn, rateOut: first.o.rateOut };
}

export type Issue = { code: string; text: string };

export function deliveryMinutes(pool: Pool, inputTokens: number, maxOutput: number) {
  const secs = inputTokens / (pool.throughput * 6) + maxOutput / pool.throughput;
  return Math.ceil(secs / 60) + 5;
}

export function modelPools(s: ProviderState, modelId: string) {
  return s.pools.filter((p) => p.modelId === modelId);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Every check the matcher runs on my candidate at close (§6 Filter). */
export function assess(
  s: ProviderState,
  a: Auction,
  rates: { rateIn: number; rateOut: number },
  pool: Pool | null,
  offer: Offer | null,
  t: number,
) {
  const model = getModel(a.modelId);
  const maxBill = maxBillFor(a.inputTokens, a.maxOutput, rates.rateIn, rates.rateOut);
  const creditMax = creditFor(a.inputTokens, a.maxOutput, rates.rateIn, rates.rateOut);
  const bond = bondFor(maxBill);
  const free = bondFree(s, t);
  const issues: Issue[] = [];
  const add = (code: string, text: string) => issues.push({ code, text });
  let deliveryMin: number | null = null;

  if (!pool) {
    add("no_pool", `No pool serves ${model?.name ?? a.modelId}.`);
  } else {
    if (pool.stage !== "approved") add("pool_not_approved", `${pool.name} is still in setup.`);
    const h = poolHealth(pool, t);
    if (pool.stage === "approved" && !h.ready) add(h.word === "Excluded" ? "heartbeat_missing" : "probe_failed", `${pool.name}: ${h.detail}`);
    if (a.regions && !a.regions.includes(pool.region))
      add("region_restricted", `Buyer allows ${a.regions.join(", ")}. ${pool.name} is ${pool.region}.`);
    const cap = offer ? offer.slots : pool.slots;
    if (slotsInUse(s, pool.id, t) >= cap) add("no_free_slot", `All ${cap} slots on ${pool.name} are busy.`);
    deliveryMin = deliveryMinutes(pool, a.inputTokens, a.maxOutput);
    if (deliveryMin > a.windowH * 60) add("late_delivery", `Needs ${span(deliveryMin * M_)}. Window is ${a.windowH} h.`);
  }
  if (offer) {
    if (offer.paused) add("offer_paused", "Your offer is paused.");
    if (offer.expiresAt <= t) add("offer_expired", "Your offer has expired.");
    const hour = new Date(t).getUTCHours();
    if (hour < offer.fromH || hour >= offer.toH) add("outside_hours", `Your hours are ${pad(offer.fromH)}:00 to ${pad(offer.toH)}:00 UTC.`);
    if (a.rows < offer.minRows) add("below_min_rows", `${a.rows.toLocaleString("en-US")} rows, your minimum is ${offer.minRows}.`);
    if (!offer.tiers.includes(a.windowH)) add("tier_not_offered", `Your offer skips ${a.windowH} h windows.`);
  }
  if (maxBill > a.budget) add("over_budget", "Max bill is above the budget.");
  if (bond > free) add("low_collateral", `Bond ${fmtUsdg(bond)}, free ${fmtUsdg(Math.max(0, free))} USDG.`);

  return { maxBill, creditMax, bond, free, deliveryMin, issues, canWin: issues.length === 0 };
}

// ---------- sync: closes auctions and moves setup along ----------

function closeAuction(s: ProviderState, a: Auction): ProviderState {
  const t = a.closesAt;
  const plan = planFor(s, a, t);
  if (!plan) return s;
  const base = { auctionId: a.id, k: a.k, at: t, winning: a.compBest, qualified: a.compCount, receipt: `0x${hex(16)}` };
  if (plan.source === "withdrawn") {
    const r: Result = { ...base, outcome: "withdrawn", code: "withdrawn", reason: "You withdrew.", source: "manual", mine: null };
    return { ...s, results: [r, ...s.results] };
  }
  const v = assess(s, a, plan, plan.pool, plan.offer, t);
  if (!v.canWin) {
    const first = v.issues[0];
    const r: Result = { ...base, outcome: "excluded", code: first.code, reason: ISSUE_WORD[first.code] ?? first.text, source: plan.source, mine: v.maxBill };
    return { ...s, results: [r, ...s.results] };
  }
  const won = a.compBest === null || v.maxBill < a.compBest;
  const result: Result = {
    ...base,
    outcome: won ? "won" : "lost",
    code: null,
    reason: won ? null : "A lower max bill won.",
    source: plan.source,
    mine: v.maxBill,
    winning: won ? v.maxBill : a.compBest,
    qualified: a.compCount + 1,
  };
  if (!won || !plan.pool) return { ...s, results: [result, ...s.results] };
  const r = rng(`${a.id}-run`);
  const minutes = v.deliveryMin ?? 30;
  const l = lease({
    id: `lease_${a.k.toString(36)}`,
    jobId: `job_${a.k.toString(16).slice(-4)}`,
    auctionId: a.id,
    poolId: plan.pool.id,
    modelId: a.modelId,
    rows: a.rows,
    inputTokens: a.inputTokens,
    maxOutput: a.maxOutput,
    actualOutput: Math.round(a.maxOutput * (0.2 + r() * 0.4)),
    rateIn: plan.rateIn,
    rateOut: plan.rateOut,
    awardedAt: t + 4 * S_,
    deadline: a.opensAt + a.windowH * H_,
    base: 0,
    markAt: t + 10 * S_,
    rate: a.rows / (minutes * 60 * 0.9),
  });
  return { ...s, results: [result, ...s.results], leases: [l, ...s.leases] };
}

export function syncProvider(now: number) {
  set((s) => {
    if (!s.hydrated) return s;
    let next = s;
    // Setup steps that wait on the runner or the operator.
    if (next.pools.some((p) => p.stage === "token" || p.stage === "benchmarking" || p.stage === "review")) {
      let moved = false;
      const pools = next.pools.map((p): Pool => {
        if (p.stage === "token" && now - p.stageAt > 4 * S_) {
          moved = true;
          return { ...p, stage: "connected", stageAt: now, token: null, credential: `mc_${hex(12)}`, credentialAt: now, silentSince: null };
        }
        if (p.stage === "benchmarking" && now - p.stageAt > 3.5 * S_) {
          moved = true;
          const r = rng(`${p.id}-bench-${p.stageAt}`);
          const bench: Bench = {
            version: "bench 1.2",
            ttftMs: Math.round(320 + r() * 260),
            tps: Math.round(p.throughput * (0.92 + r() * 0.1)),
            errorPct: Math.round(r() * 4) / 10,
            at: now,
          };
          return { ...p, stage: "review", stageAt: now, bench };
        }
        if (p.stage === "review" && now - p.stageAt > 3 * S_) {
          moved = true;
          return { ...p, stage: "approved", stageAt: now, createdAt: now };
        }
        return p;
      });
      if (moved) next = { ...next, pools };
    }
    // Close every auction that ended since the last pass (only the last ten minutes count).
    const lastK = Math.floor((now - AUCTION_MS) / AUCTION_EVERY_MS);
    if (lastK > next.syncedK) {
      const fromK = Math.max(next.syncedK + 1, Math.ceil((now - RECENT_MS - AUCTION_MS) / AUCTION_EVERY_MS));
      for (let k = fromK; k <= lastK; k++) next = closeAuction(next, auctionAt(k));
      next = { ...next, syncedK: lastK, results: next.results.slice(0, 60) };
    }
    return next;
  });
}

// ---------- actions ----------

export type Ack =
  | { ok: true; seq: number; digest: string; at: number; revision: number; kind: "bid" | "withdraw" }
  | { ok: false; code: string; text: string };

function record(a: Auction, b: Pick<Bid, "kind" | "poolId" | "rateIn" | "rateOut">, now: number): Ack {
  if (now >= a.closesAt) return { ok: false, code: "late_bid", text: "Bids closed. Not recorded." };
  const s = getProvider();
  const seq = s.seq + 1;
  const bid: Bid = { ...b, auctionId: a.id, seq, digest: `0x${hex(32)}`, at: now };
  const revision = s.bids.filter((x) => x.auctionId === a.id).length + 1;
  set((st) => ({ ...st, seq, bids: [...st.bids, bid].slice(-200) }));
  return { ok: true, seq, digest: bid.digest, at: now, revision, kind: b.kind };
}

export function sendBid(a: Auction, poolId: string, rateIn: number, rateOut: number, now = Date.now()): Ack {
  return record(a, { kind: "bid", poolId, rateIn, rateOut }, now);
}

export function withdrawBid(a: Auction, now = Date.now()): Ack {
  return record(a, { kind: "withdraw", poolId: "", rateIn: 0, rateOut: 0 }, now);
}

export type OfferInput = Omit<Offer, "id" | "revision" | "updatedAt" | "paused">;

export function saveOffer(id: string | null, input: OfferInput, now = Date.now()): Offer {
  const s = getProvider();
  const prev = id ? s.offers.find((o) => o.id === id) : undefined;
  const saved: Offer = prev
    ? { ...prev, ...input, revision: prev.revision + 1, updatedAt: now }
    : { ...input, id: `off_${hex(3)}`, paused: false, revision: 1, updatedAt: now };
  set((st) => ({ ...st, offers: prev ? st.offers.map((o) => (o.id === saved.id ? saved : o)) : [...st.offers, saved] }));
  return saved;
}

export function setOfferPaused(id: string, paused: boolean, now = Date.now()) {
  set((s) => ({ ...s, offers: s.offers.map((o) => (o.id === id ? { ...o, paused, revision: o.revision + 1, updatedAt: now } : o)) }));
}

export function extendOffer(id: string, ms = D_, now = Date.now()) {
  set((s) => ({
    ...s,
    offers: s.offers.map((o) => (o.id === id ? { ...o, expiresAt: Math.max(o.expiresAt, now) + ms, revision: o.revision + 1, updatedAt: now } : o)),
  }));
}

export function withdrawOffer(id: string) {
  set((s) => ({ ...s, offers: s.offers.filter((o) => o.id !== id) }));
}

/** Give a running lease one more slot from its pool. False if the pool has none free. */
export function addSlot(leaseId: string, now = Date.now()) {
  const s = getProvider();
  const l = s.leases.find((x) => x.id === leaseId);
  const pool = l && poolOf(s, l.poolId);
  if (!l || !pool || slotsInUse(s, pool.id, now) >= pool.slots) return false;
  const done = rowsDone(l, now, pool);
  const per = l.rate / l.slots;
  set((st) => ({
    ...st,
    leases: st.leases.map((x) => (x.id === leaseId ? { ...x, base: done, markAt: now, rate: x.rate + per, slots: x.slots + 1, version: x.version + 1 } : x)),
  }));
  return true;
}

export function restartRunner(poolId: string, now = Date.now()) {
  set((s) => {
    const pool = poolOf(s, poolId);
    if (!pool) return s;
    // Leases on a silent runner stood still; they continue from where they stopped.
    const leases = s.leases.map((l) =>
      l.poolId === poolId && leasePhase(s, l, now) === "running" ? { ...l, base: rowsDone(l, now, pool), markAt: now, version: l.version + 1 } : l,
    );
    return {
      ...s,
      leases,
      pools: s.pools.map((p) => (p.id === poolId ? { ...p, silentSince: null, restartAt: now, createdAt: now - 1000 } : p)),
    };
  });
}

export function revokeCredential(poolId: string, now = Date.now()) {
  set((s) => ({
    ...s,
    pools: s.pools.map((p) => (p.id === poolId ? { ...p, credential: null, credentialAt: null, silentSince: now, stage: "applied", stageAt: now } : p)),
  }));
}

export function claimEarnings(now = Date.now()) {
  const s = getProvider();
  const ready = s.leases.filter((l) => leasePhase(s, l, now) === "settled");
  const amount = ready.reduce((a, l) => a + leaseCredit(l), 0);
  if (!amount) return null;
  const move: Move = { id: `mv_${hex(3)}`, kind: "payout", amount, at: now, tx: tx() };
  set((st) => ({ ...st, claimed: [...st.claimed, ...ready.map((l) => l.id)], walletUsdg: st.walletUsdg + amount, moves: [move, ...st.moves] }));
  return move;
}

export type MoneyResult = { ok: true; move: Move } | { ok: false; text: string };

export function depositBond(amount: number, now = Date.now()): MoneyResult {
  const s = getProvider();
  if (amount <= 0) return { ok: false, text: "Enter an amount above zero." };
  if (amount > s.walletUsdg) return { ok: false, text: `Wallet holds ${fmtUsdg(s.walletUsdg)} USDG.` };
  const move: Move = { id: `mv_${hex(3)}`, kind: "deposit", amount, at: now, tx: tx() };
  set((st) => ({ ...st, walletUsdg: st.walletUsdg - amount, bondTotal: st.bondTotal + amount, moves: [move, ...st.moves] }));
  return { ok: true, move };
}

export function withdrawReason(s: ProviderState, amount: number, now: number) {
  const free = bondFree(s, now);
  if (amount <= 0) return "Enter an amount above zero.";
  if (amount <= free) return null;
  const locked = bondLocked(s, now);
  const pending = bondPending(s);
  return `Only ${fmtUsdg(Math.max(0, free))} USDG is free. ${fmtUsdg(locked)} locked${pending ? `, ${fmtUsdg(pending)} held` : ""}.`;
}

export function withdrawBond(amount: number, now = Date.now()): MoneyResult {
  const why = withdrawReason(getProvider(), amount, now);
  if (why) return { ok: false, text: why };
  const move: Move = { id: `mv_${hex(3)}`, kind: "withdraw", amount, at: now, tx: tx() };
  set((st) => ({ ...st, walletUsdg: st.walletUsdg + amount, bondTotal: st.bondTotal - amount, moves: [move, ...st.moves] }));
  return { ok: true, move };
}

export function addEvidence(caseId: string, note: string, now = Date.now()) {
  const digest = `0x${hex(32)}`;
  set((s) => ({ ...s, disputes: s.disputes.map((d) => (d.id === caseId ? { ...d, evidence: [...d.evidence, { at: now, digest, note }] } : d)) }));
  return digest;
}

// Setup (§4): Apply, Connect, Benchmark, Bond, Offer, Monitor.

export type PoolApplication = Pick<Pool, "name" | "region" | "hardware" | "modelId" | "runtime" | "precision" | "throughput" | "slots" | "retention" | "contact">;

export function newPoolDraft(now = Date.now()) {
  const id = `pool_${hex(3)}`;
  const pool: Pool = {
    id,
    name: "",
    region: "US",
    hardware: "",
    modelId: "llama-3.1-8b",
    runtime: "vLLM 0.6",
    precision: "BF16",
    throughput: 2000,
    slots: 4,
    retention: "delete-24h",
    contact: "",
    stage: "draft",
    createdAt: now,
    stageAt: now,
    token: null,
    credential: null,
    credentialAt: null,
    silentSince: null,
    restartAt: null,
    bench: null,
  };
  set((s) => ({ ...s, pools: [...s.pools, pool] }));
  return id;
}

export function submitApplication(id: string, app: PoolApplication, now = Date.now()) {
  set((s) => ({ ...s, pools: s.pools.map((p) => (p.id === id ? { ...p, ...app, stage: "applied", stageAt: now } : p)) }));
}

export function issueToken(id: string, now = Date.now()) {
  set((s) => ({ ...s, pools: s.pools.map((p) => (p.id === id ? { ...p, token: `enr_${hex(16)}`, stage: "token", stageAt: now } : p)) }));
}

export function runBenchmark(id: string, now = Date.now()) {
  set((s) => ({ ...s, pools: s.pools.map((p) => (p.id === id ? { ...p, stage: "benchmarking", stageAt: now } : p)) }));
}

export function removePool(id: string) {
  set((s) => ({ ...s, pools: s.pools.filter((p) => p.id !== id), offers: s.offers.filter((o) => o.poolId !== id) }));
}

export type StepId = "Apply" | "Connect" | "Benchmark" | "Bond" | "Offer" | "Monitor";
export type StepView = { id: StepId; state: "done" | "now" | "wait" | "todo"; word: string };

const ORDER: Stage[] = ["draft", "applied", "token", "connected", "benchmarking", "review", "approved"];

export function poolSteps(s: ProviderState, p: Pool, t: number): StepView[] {
  const at = ORDER.indexOf(p.stage);
  const offer = s.offers.find((o) => o.poolId === p.id);
  const bondOk = s.bondTotal > 0;
  const h = poolHealth(p, t);
  return [
    { id: "Apply", state: at >= 1 ? "done" : "now", word: at >= 1 ? "Done" : "Next" },
    {
      id: "Connect",
      state: at >= 3 ? "done" : at === 2 ? "wait" : at === 1 ? "now" : "todo",
      word: at >= 3 ? "Done" : at === 2 ? "Waiting for runner" : at === 1 ? "Next" : "Later",
    },
    {
      id: "Benchmark",
      state: at >= 6 ? "done" : at === 4 || at === 5 ? "wait" : at === 3 ? "now" : "todo",
      word: at >= 6 ? "Approved" : at === 4 ? "Running" : at === 5 ? "Operator review" : at === 3 ? "Next" : "Later",
    },
    { id: "Bond", state: bondOk ? "done" : at >= 6 ? "now" : "todo", word: bondOk ? "Done" : at >= 6 ? "Deposit needed" : "Later" },
    {
      id: "Offer",
      state: offer ? "done" : at >= 6 && bondOk ? "now" : "todo",
      word: offer ? (offer.paused ? "Paused" : "Published") : at >= 6 && bondOk ? "Next" : "Later",
    },
    {
      id: "Monitor",
      state: offer && at >= 6 ? (h.ready ? "done" : "wait") : "todo",
      word: offer && at >= 6 ? (h.ready ? "Live" : h.word) : "Later",
    },
  ];
}

export const RETENTION: { id: string; label: string }[] = [
  { id: "delete-24h", label: "Delete 24 h after delivery" },
  { id: "delete-delivery", label: "Delete at delivery" },
  { id: "keep-7d", label: "Keep 7 days, then delete" },
];

/** Short words for the matcher's reason codes, for dense rows. The code itself stays on receipts. */
export const ISSUE_WORD: Record<string, string> = {
  no_pool: "No pool for this model",
  pool_not_approved: "Pool still in setup",
  heartbeat_missing: "Pool has no heartbeat",
  probe_failed: "Probe failed",
  region_restricted: "Region not allowed",
  no_free_slot: "No free slot",
  late_delivery: "Too slow for the window",
  offer_paused: "Offer paused",
  offer_expired: "Offer expired",
  outside_hours: "Outside your hours",
  below_min_rows: "Under your minimum rows",
  tier_not_offered: "Window not in your offer",
  over_budget: "Above the budget",
  low_collateral: "Not enough free bond",
  withdrawn: "You withdrew",
};
