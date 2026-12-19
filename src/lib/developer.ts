"use client";

// Prototype state for the Developers screen: API keys and webhook
// subscriptions (whitepaper §13 and §15). Kept in this browser under its own key.
// Every secret is random example data and works nowhere.

import { useSyncExternalStore } from "react";
import { hex } from "./store";

export const DEV_KEY = "dawnbid-dev-v1";

const M = 60_000;
const H = 60 * M;
const D = 24 * H;

export type Env = "test" | "live";

export const SCOPES: { id: string; label: string }[] = [
  { id: "market.read", label: "Models and quotes" },
  { id: "files.write", label: "Upload files" },
  { id: "batches.write", label: "Create batches" },
  { id: "batches.read", label: "Status and invoices" },
  { id: "results.read", label: "Download results" },
  { id: "batches.stop", label: "Stop jobs" },
];

export const EVENTS = [
  "quote.expired",
  "batch.funded",
  "auction.awarded",
  "auction.unmatched",
  "batch.at_risk",
  "batch.reassigned",
  "batch.delivered",
  "settlement.proposed",
  "dispute.opened",
  "dispute.resolved",
  "batch.settled",
  "batch.refunded",
] as const;

/** Wait before each retry after a failed attempt: 1 min, 5 min, 30 min, 2 h, 12 h. */
export const RETRY_MS = [1 * M, 5 * M, 30 * M, 2 * H, 12 * H];
export const RETRY_LABELS = ["1 min", "5 min", "30 min", "2 h", "12 h"];
export const REPLAY_MS = 7 * D;

export type ApiKey = {
  id: string;
  name: string;
  env: Env;
  secret: string;
  scopes: string[];
  createdAt: number;
  lastUsedAt: number | null;
  rotatedAt: number | null;
  revokedAt: number | null;
};

export type Delivery = {
  id: string;
  eventId: string;
  event: string;
  jobId: string | null;
  at: number;
  attempt: number;
  code: number | null; // null: timed out
  nextRetryAt: number | null;
};

export type Hook = {
  id: string;
  url: string;
  events: string[];
  secret: string;
  enabled: boolean;
  createdAt: number;
  deliveries: Delivery[];
};

export type DevState = { hydrated: boolean; loadError: boolean; keys: ApiKey[]; hooks: Hook[] };

const EMPTY: DevState = { hydrated: false, loadError: false, keys: [], hooks: [] };

const keySecret = (env: Env) => `db_${env}_${hex(20)}`;
const hookSecret = () => `whsec_${hex(20)}`;
const evtId = () => `evt_${hex(6)}`;

export const ok = (code: number | null) => code !== null && code >= 200 && code < 300;

function example(now: number): DevState {
  const failing = evtId();
  return {
    hydrated: true,
    loadError: false,
    keys: [
      {
        id: "key_1",
        name: "Local scripts",
        env: "test",
        secret: keySecret("test"),
        scopes: ["market.read", "files.write", "batches.write", "batches.read"],
        createdAt: now - 12 * D,
        lastUsedAt: now - 2 * H,
        rotatedAt: null,
        revokedAt: null,
      },
      {
        id: "key_2",
        name: "Nightly batch pipeline",
        env: "live",
        secret: keySecret("live"),
        scopes: ["market.read", "files.write", "batches.write", "batches.read", "results.read"],
        createdAt: now - 30 * D,
        lastUsedAt: now - 6 * H,
        rotatedAt: null,
        revokedAt: null,
      },
      {
        id: "key_3",
        name: "Old laptop",
        env: "live",
        secret: keySecret("live"),
        scopes: ["market.read", "batches.read"],
        createdAt: now - 60 * D,
        lastUsedAt: now - 21 * D,
        rotatedAt: null,
        revokedAt: now - 20 * D,
      },
    ],
    hooks: [
      {
        id: "wh_1",
        url: "https://example.com/hooks/dawnbid",
        events: ["auction.awarded", "auction.unmatched", "batch.at_risk", "batch.delivered", "batch.settled", "batch.refunded"],
        secret: hookSecret(),
        enabled: true,
        createdAt: now - 20 * D,
        deliveries: [
          { id: "dl_4", eventId: failing, event: "auction.awarded", jobId: "job_9d3c", at: now - 3 * M, attempt: 2, code: 503, nextRetryAt: now + 2 * M },
          { id: "dl_3", eventId: failing, event: "auction.awarded", jobId: "job_9d3c", at: now - 4 * M, attempt: 1, code: 503, nextRetryAt: null },
          { id: "dl_2", eventId: evtId(), event: "batch.settled", jobId: "job_71", at: now - 6 * H, attempt: 1, code: 200, nextRetryAt: null },
          { id: "dl_1", eventId: evtId(), event: "batch.delivered", jobId: "job_71", at: now - 30 * H, attempt: 1, code: 200, nextRetryAt: null },
        ],
      },
      {
        id: "wh_2",
        url: "https://example.org/dawnbid/events",
        events: ["batch.settled", "batch.refunded"],
        secret: hookSecret(),
        enabled: false,
        createdAt: now - 45 * D,
        deliveries: [
          { id: "dl_5", eventId: evtId(), event: "batch.refunded", jobId: "job_44a1", at: now - 9 * D, attempt: 1, code: 200, nextRetryAt: null },
        ],
      },
    ],
  };
}

// ---------- store plumbing ----------

let state: DevState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(DEV_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<DevState>;
      if (!Array.isArray(saved.keys) || !Array.isArray(saved.hooks)) throw new Error("bad shape");
      state = { ...EMPTY, ...saved, hydrated: true, loadError: false };
    } else {
      state = example(Date.now());
    }
  } catch {
    state = { ...example(Date.now()), loadError: true };
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== DEV_KEY) return;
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
    localStorage.setItem(DEV_KEY, JSON.stringify(rest));
  } catch {
    // Storage blocked: the screen keeps working for this visit.
  }
}

function emit() {
  listeners.forEach((l) => l());
}

function set(fn: (s: DevState) => DevState) {
  load();
  state = fn(state);
  persist();
  emit();
}

function getDev() {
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

export function useDev() {
  return useSyncExternalStore(subscribe, getDev, () => EMPTY);
}

export function dismissDevError() {
  set((s) => ({ ...s, loadError: false }));
}

export function resetDevExample() {
  set(() => example(Date.now()));
}

// ---------- keys ----------

export function createKey(name: string, env: Env, scopes: string[], now = Date.now()) {
  const key: ApiKey = { id: `key_${hex(3)}`, name, env, secret: keySecret(env), scopes, createdAt: now, lastUsedAt: null, rotatedAt: null, revokedAt: null };
  set((s) => ({ ...s, keys: [key, ...s.keys] }));
  return key;
}

export function rotateKey(id: string, now = Date.now()) {
  set((s) => ({ ...s, keys: s.keys.map((k) => (k.id === id ? { ...k, secret: keySecret(k.env), rotatedAt: now } : k)) }));
}

export function revokeKey(id: string, now = Date.now()) {
  set((s) => ({ ...s, keys: s.keys.map((k) => (k.id === id ? { ...k, revokedAt: now } : k)) }));
}

// ---------- webhooks ----------

export function validHookUrl(v: string) {
  try {
    const u = new URL(v.trim());
    if (u.protocol !== "https:") return "Use an https:// address.";
    if (!u.hostname.includes(".")) return "Use a full public host name.";
    return null;
  } catch {
    return "Start with https://";
  }
}

export function createHook(url: string, events: string[], now = Date.now()) {
  const hook: Hook = { id: `wh_${hex(3)}`, url: url.trim(), events, secret: hookSecret(), enabled: true, createdAt: now, deliveries: [] };
  set((s) => ({ ...s, hooks: [hook, ...s.hooks] }));
  return hook;
}

export function setHookEnabled(id: string, enabled: boolean) {
  set((s) => ({ ...s, hooks: s.hooks.map((h) => (h.id === id ? { ...h, enabled } : h)) }));
}

export function rotateHookSecret(id: string) {
  set((s) => ({ ...s, hooks: s.hooks.map((h) => (h.id === id ? { ...h, secret: hookSecret() } : h)) }));
}

export function deleteHook(id: string) {
  set((s) => ({ ...s, hooks: s.hooks.filter((h) => h.id !== id) }));
}

/** A signed test event. Example endpoints answer 200. */
export function testHook(id: string, now = Date.now()) {
  const d: Delivery = { id: `dl_${hex(4)}`, eventId: evtId(), event: "webhook.test", jobId: null, at: now, attempt: 1, code: 200, nextRetryAt: null };
  set((s) => ({ ...s, hooks: s.hooks.map((h) => (h.id === id ? { ...h, deliveries: [d, ...h.deliveries] } : h)) }));
  return d;
}

/** Send the same event again with the same event ID, signed fresh. Allowed for seven days. */
export function replayDelivery(hookId: string, deliveryId: string, now = Date.now()): { ok: true } | { ok: false; text: string } {
  const h = getDev().hooks.find((x) => x.id === hookId);
  const d = h?.deliveries.find((x) => x.id === deliveryId);
  if (!h || !d) return { ok: false, text: "That delivery no longer exists." };
  if (now - d.at > REPLAY_MS) return { ok: false, text: "Replay closes 7 days after the event." };
  const next: Delivery = { ...d, id: `dl_${hex(4)}`, at: now, attempt: d.attempt + 1, code: 200, nextRetryAt: null };
  set((s) => ({
    ...s,
    hooks: s.hooks.map((x) =>
      x.id === hookId
        ? { ...x, deliveries: [next, ...x.deliveries.map((y) => (y.eventId === d.eventId ? { ...y, nextRetryAt: null } : y))] }
        : x,
    ),
  }));
  return { ok: true };
}
