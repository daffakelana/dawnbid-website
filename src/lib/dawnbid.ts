// Money and auction rules from the DawnBid whitepaper v1.0.
// All money is integer micro-USDG (1 USDG = 1,000,000) and every division floors.

export const MICRO = BigInt(1_000_000);
export const FEE_BPS = BigInt(500); // 5% protocol fee
export const BPS = BigInt(10_000);
export const PILOT_JOB_LIMIT = BigInt(25) * MICRO; // 25 USDG per job during the pilot
export const AUCTION_SECONDS = 120; // bids close at T + 120 s
export const AWARD_DEADLINE_SECONDS = 300; // no award by T + 300 s refunds the buyer

export const WINDOWS_H = [1, 6, 12, 24, 48, 72] as const;
export type WindowH = (typeof WINDOWS_H)[number];

/** "1.155000" from BigInt(1155000). Always 6 decimals, the unit is shown separately. */
export function formatUsdg(micro: bigint): string {
  const neg = micro < BigInt(0);
  const abs = neg ? -micro : micro;
  const whole = abs / MICRO;
  const frac = (abs % MICRO).toString().padStart(6, "0");
  return `${neg ? "-" : ""}${whole.toLocaleString("en-US")}.${frac}`;
}

/** Parses a USDG amount typed by a person. Returns null when it is not a valid amount. */
export function parseUsdg(input: string): bigint | null {
  const s = input.trim();
  if (!/^\d+(\.\d{0,6})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  return BigInt(whole) * MICRO + BigInt(frac.padEnd(6, "0"));
}

/** Parses a whole token count, allowing thousands separators. */
export function parseTokens(input: string): bigint | null {
  const s = input.replace(/[,_\s]/g, "");
  if (!/^\d{1,12}$/.test(s)) return null;
  return BigInt(s);
}

export function formatTokens(n: bigint): string {
  return n.toLocaleString("en-US");
}

/** Provider credit = floor((I * a + O * b) / 1,000,000), rates in micro-USDG per 1M tokens. */
export function providerCredit(input: bigint, output: bigint, rateIn: bigint, rateOut: bigint) {
  return (input * rateIn + output * rateOut) / MICRO;
}

/** Fee = floor(compute * 500 / 10,000). */
export function protocolFee(compute: bigint) {
  return (compute * FEE_BPS) / BPS;
}

export function formatClock(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export type Offer = {
  id: string;
  provider: string;
  maxBill: bigint;
  deliveryMin: number; // promised finish, minutes after T
  arrivesAtSec: number; // seconds after the auction opens
  seq: number; // receipt order, the last tie-breaker
};

// The three offers from the whitepaper's worked example.
export const EXAMPLE_OFFERS: Offer[] = [
  { id: "A", provider: "Provider A", maxBill: BigInt(1_890_000), deliveryMin: 135, arrivesAtSec: 22, seq: 1 },
  { id: "B", provider: "Provider B", maxBill: BigInt(1_575_000), deliveryMin: 310, arrivesAtSec: 58, seq: 2 },
  { id: "C", provider: "Provider C", maxBill: BigInt(1_260_000), deliveryMin: 480, arrivesAtSec: 91, seq: 3 },
];

export const EXAMPLE_BUDGET = BigInt(2_000_000);
export const EXAMPLE_WINDOW: WindowH = 6;
// Winning rates in the worked example: 0.50 USDG per 1M input tokens, 1.00 per 1M output tokens.
export const EXAMPLE_RATE_IN = BigInt(500_000);
export const EXAMPLE_RATE_OUT = BigInt(1_000_000);
export const EXAMPLE_INPUT_TOKENS = BigInt(2_000_000);
export const EXAMPLE_OUTPUT_TOKENS = BigInt(100_000);

export type Verdict = "eligible" | "over-budget" | "too-late";

export function judge(offer: Offer, budget: bigint, windowH: number): Verdict {
  if (offer.maxBill > budget) return "over-budget";
  if (offer.deliveryMin > windowH * 60) return "too-late";
  return "eligible";
}

/** Lowest max bill wins, then the earliest delivery, then the earliest receipt. */
export function rank(offers: Offer[], budget: bigint, windowH: number): Offer[] {
  return offers
    .filter((o) => judge(o, budget, windowH) === "eligible")
    .sort((a, b) => {
      if (a.maxBill !== b.maxBill) return a.maxBill < b.maxBill ? -1 : 1;
      if (a.deliveryMin !== b.deliveryMin) return a.deliveryMin - b.deliveryMin;
      return a.seq - b.seq;
    });
}
