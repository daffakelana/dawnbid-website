// Example market for the prototype. Rates are clearing prices in micro-USDG per
// 1M tokens for the 6 hour window; other windows scale by WINDOW_FACTOR.
import type { WindowH } from "./dawnbid";

export type Model = {
  id: string;
  name: string;
  family: string;
  revision: string;
  context: number; // tokens per row, input plus max output
  rateIn: number; // micro-USDG per 1M input tokens, 6h window
  rateOut: number; // micro-USDG per 1M output tokens, 6h window
  regions: string[];
  providersReady: number;
  tasks30d: number; // finished tasks in the last 30 days, all providers
  onTime30d: number; // percent delivered inside the window
  windows: WindowH[]; // windows with at least one ready route
  rateAgeMin: number; // minutes since the rate was last confirmed
  outTps: number; // conservative output tokens per second for one ready deployment
};

export const STALE_AFTER_MIN = 60;

export const MODELS: Model[] = [
  {
    id: "llama-3.1-8b",
    name: "Llama 3.1 8B Instruct",
    family: "Meta",
    revision: "rev 2024-07-23",
    context: 128_000,
    rateIn: 500_000,
    rateOut: 1_000_000,
    regions: ["US", "EU", "APAC"],
    providersReady: 6,
    tasks30d: 412,
    onTime30d: 98.6,
    windows: [1, 6, 12, 24, 48, 72],
    rateAgeMin: 4,
    outTps: 2_400,
  },
  {
    id: "qwen2.5-7b",
    name: "Qwen2.5 7B Instruct",
    family: "Alibaba",
    revision: "rev 2024-09-19",
    context: 32_768,
    rateIn: 420_000,
    rateOut: 900_000,
    regions: ["US", "APAC"],
    providersReady: 4,
    tasks30d: 288,
    onTime30d: 97.9,
    windows: [1, 6, 12, 24, 48, 72],
    rateAgeMin: 11,
    outTps: 2_600,
  },
  {
    id: "mistral-small",
    name: "Mistral Small 24B",
    family: "Mistral",
    revision: "rev 2501",
    context: 32_768,
    rateIn: 900_000,
    rateOut: 1_800_000,
    regions: ["EU"],
    providersReady: 2,
    tasks30d: 154,
    onTime30d: 96.1,
    windows: [6, 12, 24, 48, 72],
    rateAgeMin: 23,
    outTps: 900,
  },
  {
    id: "llama-3.3-70b",
    name: "Llama 3.3 70B Instruct",
    family: "Meta",
    revision: "rev 2024-12-06",
    context: 128_000,
    rateIn: 2_100_000,
    rateOut: 3_400_000,
    regions: ["US", "EU"],
    providersReady: 3,
    tasks30d: 131,
    onTime30d: 95.4,
    windows: [12, 24, 48, 72],
    rateAgeMin: 7,
    outTps: 420,
  },
  {
    id: "qwen2.5-32b",
    name: "Qwen2.5 32B Instruct",
    family: "Alibaba",
    revision: "rev 2024-09-19",
    context: 32_768,
    rateIn: 1_200_000,
    rateOut: 2_200_000,
    regions: ["APAC"],
    providersReady: 2,
    tasks30d: 8,
    onTime30d: 100,
    windows: [24, 48, 72],
    rateAgeMin: 38,
    outTps: 700,
  },
  {
    id: "gemma-2-9b",
    name: "Gemma 2 9B Instruct",
    family: "Google",
    revision: "rev 2024-06-27",
    context: 8_192,
    rateIn: 550_000,
    rateOut: 1_050_000,
    regions: ["US"],
    providersReady: 1,
    tasks30d: 76,
    onTime30d: 94.7,
    windows: [6, 12, 24],
    rateAgeMin: 140,
    outTps: 2_000,
  },
];

// Longer windows let providers use idle hours, so they bid lower.
export const WINDOW_FACTOR: Record<WindowH, number> = {
  1: 1.85,
  6: 1,
  12: 0.82,
  24: 0.72,
  48: 0.66,
  72: 0.62,
};

/**
 * Conservative run time in whole minutes for one deployment: prompt tokens read at ten
 * times the output speed, every row writing up to its max_tokens (whitepaper §5).
 */
export function runMinutes(m: Model, inputTokens: number, maxOutput: number) {
  return Math.max(1, Math.ceil((inputTokens / (m.outTps * 10) + maxOutput / m.outTps) / 60));
}

export function getModel(id: string | undefined) {
  return MODELS.find((m) => m.id === id);
}

export function isStale(m: Model) {
  return m.rateAgeMin > STALE_AFTER_MIN;
}

export function formatRate(micro: number) {
  return (micro / 1_000_000).toFixed(2);
}
