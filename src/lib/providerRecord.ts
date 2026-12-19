// Public provider record (whitepaper §17). Plain data, safe to import from server components.
// A rolling 30-day record built from finalized awards and signed delivery summaries.
// Buyer stops and outages attributed to the platform are left out of `eligible`.

export type PublicRecord = {
  id: string;
  name: string;
  region: "US" | "EU" | "APAC";
  /** Model IDs this provider has ready routes for. Auctions only invite these. */
  models: string[];
  assignments: number;
  eligible: number;
  onTime: number; // eligible assignments delivered in full before the deadline, no forced handoff
  acceptedRows: number;
  late: number;
  replacements: number;
  upheldClaims: number;
};

/** Fewer eligible assignments than this shows as limited history, never as a perfect rating. */
export const LIMITED_HISTORY = 10;

// Example data only.
export const PUBLIC_RECORDS: PublicRecord[] = [
  {
    id: "a",
    name: "Provider A",
    region: "US",
    models: ["llama-3.1-8b", "qwen2.5-7b", "llama-3.3-70b"],
    assignments: 46,
    eligible: 44,
    onTime: 43,
    acceptedRows: 381_200,
    late: 1,
    replacements: 1,
    upheldClaims: 0,
  },
  {
    id: "b",
    name: "Provider B",
    region: "EU",
    models: ["llama-3.1-8b", "mistral-small", "llama-3.3-70b"],
    assignments: 23,
    eligible: 21,
    onTime: 20,
    acceptedRows: 164_000,
    late: 1,
    replacements: 0,
    upheldClaims: 1,
  },
  {
    id: "c",
    name: "Provider C",
    region: "APAC",
    models: ["llama-3.1-8b", "qwen2.5-7b", "qwen2.5-32b"],
    assignments: 4,
    eligible: 4,
    onTime: 4,
    acceptedRows: 12_800,
    late: 0,
    replacements: 0,
    upheldClaims: 0,
  },
  {
    id: "d",
    name: "Provider D",
    region: "US",
    models: ["llama-3.1-8b", "qwen2.5-7b", "llama-3.3-70b", "gemma-2-9b"],
    assignments: 31,
    eligible: 30,
    onTime: 27,
    acceptedRows: 240_600,
    late: 3,
    replacements: 1,
    upheldClaims: 0,
  },
  {
    id: "e",
    name: "Provider E",
    region: "EU",
    models: ["llama-3.1-8b", "mistral-small"],
    assignments: 9,
    eligible: 8,
    onTime: 8,
    acceptedRows: 52_400,
    late: 0,
    replacements: 0,
    upheldClaims: 0,
  },
  {
    id: "f",
    name: "Provider F",
    region: "APAC",
    models: ["llama-3.1-8b", "qwen2.5-7b", "qwen2.5-32b"],
    assignments: 17,
    eligible: 16,
    onTime: 15,
    acceptedRows: 98_300,
    late: 1,
    replacements: 0,
    upheldClaims: 0,
  },
];

export function recordById(id: string) {
  return PUBLIC_RECORDS.find((r) => r.id === id) ?? null;
}

/** Link to a provider's record, or null for a name the example data does not know. */
export function providerHref(name: string) {
  const r = PUBLIC_RECORDS.find((x) => x.name === name);
  return r ? `/app/providers/${r.id}` : null;
}

/** Share of eligible assignments delivered on time, or null when the history is too short to rate. */
export function onTimeShare(r: PublicRecord) {
  return r.eligible < LIMITED_HISTORY ? null : (r.onTime / r.eligible) * 100;
}
