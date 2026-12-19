// JSONL batch validation, run in the browser. Rules from the whitepaper:
// text subset of the OpenAI Batch format, one model per file, 1 to 10,000 rows,
// 50 MiB per file, 256 KiB per line, unique custom_id, input plus max output
// must fit the model context.
import type { Model } from "./models";

export const MAX_ROWS = 10_000;
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const MAX_LINE_BYTES = 256 * 1024;

export type RowIssue = { line: number; message: string };

export type ParsedBatch = {
  fileName: string;
  bytes: number;
  rows: number;
  model: string | null;
  inputTokens: number; // estimate
  maxOutputTokens: number; // sum of max_tokens
  largestRow: number; // input + max output of the biggest row
  ids: string[];
  preview: { id: string; prompt: string; maxTokens: number }[];
  issues: RowIssue[];
  issueCount: number;
  digest: string; // sha-256 of the file bytes, hex
};

// Rough token estimate: about 4 characters per token plus a small per-message overhead.
function estimateTokens(text: string) {
  return Math.ceil(text.length / 4);
}

export async function sha256(text: string) {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const ISSUE_LIMIT = 50;

export async function parseBatch(fileName: string, text: string): Promise<ParsedBatch> {
  const bytes = new TextEncoder().encode(text).length;
  const issues: RowIssue[] = [];
  let issueCount = 0;
  const add = (line: number, message: string) => {
    issueCount++;
    if (issues.length < ISSUE_LIMIT) issues.push({ line, message });
  };

  const ids: string[] = [];
  const seen = new Set<string>();
  const preview: ParsedBatch["preview"] = [];
  let model: string | null = null;
  let inputTokens = 0;
  let maxOutputTokens = 0;
  let largestRow = 0;

  if (bytes > MAX_FILE_BYTES) add(0, "File is larger than 50 MiB.");

  const lines = text.split(/\r?\n/);
  let rows = 0;
  lines.forEach((raw, i) => {
    const line = i + 1;
    // Whitepaper §3: blank records are rejected; only the newline that ends the file is fine.
    if (!raw.trim()) {
      if (raw === "" && i === lines.length - 1) return;
      add(line, "Blank line. Delete it.");
      return;
    }
    rows++;
    if (rows > MAX_ROWS) {
      if (rows === MAX_ROWS + 1) add(line, "More than 10,000 rows. Split the file into smaller batches.");
      return;
    }
    if (new TextEncoder().encode(raw).length > MAX_LINE_BYTES) {
      add(line, "Line is larger than 256 KiB.");
      return;
    }
    let row: unknown;
    try {
      row = JSON.parse(raw);
    } catch {
      add(line, "Not valid JSON.");
      return;
    }
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      add(line, "Each line must be a JSON object.");
      return;
    }
    const r = row as Record<string, unknown>;
    const id = r.custom_id;
    if (typeof id !== "string" || !id.trim()) {
      add(line, "Missing custom_id.");
      return;
    }
    if (id.length > 64) add(line, "custom_id must be 1 to 64 characters.");
    if (seen.has(id)) add(line, `custom_id "${id}" is used more than once.`);
    seen.add(id);
    if (r.method !== "POST") add(line, 'method must be "POST".');
    if (r.url !== "/v1/chat/completions") add(line, 'url must be "/v1/chat/completions".');
    const body = r.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== "object") {
      add(line, "Missing body.");
      return;
    }
    if (typeof body.model !== "string") add(line, "body.model is missing.");
    else if (model === null) model = body.model;
    else if (body.model !== model) add(line, `Only one model per file. Found "${body.model}" after "${model}".`);
    const messages = body.messages;
    if (!Array.isArray(messages) || messages.length === 0) {
      add(line, "body.messages must be a non-empty list.");
      return;
    }
    let text = "";
    let last = "";
    for (const m of messages) {
      const content = (m as Record<string, unknown>)?.content;
      if (typeof content !== "string") {
        add(line, "Only text messages are supported.");
        return;
      }
      text += content;
      last = content;
    }
    const maxTokens = body.max_tokens;
    if (typeof maxTokens !== "number" || !Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 4096) {
      add(line, "body.max_tokens must be a whole number from 1 to 4,096.");
      return;
    }
    const temp = body.temperature;
    if (temp !== undefined && (typeof temp !== "number" || temp < 0 || temp > 2)) {
      add(line, "body.temperature must be a number from 0 to 2.");
    }
    const rowIn = estimateTokens(text) + 4 * messages.length;
    inputTokens += rowIn;
    maxOutputTokens += maxTokens;
    largestRow = Math.max(largestRow, rowIn + maxTokens);
    ids.push(id);
    if (preview.length < 3) preview.push({ id, prompt: last.slice(0, 160), maxTokens });
  });

  if (rows === 0) add(0, "The file has no rows.");

  return {
    fileName,
    bytes,
    rows: Math.min(rows, MAX_ROWS),
    model,
    inputTokens,
    maxOutputTokens,
    largestRow,
    ids,
    preview,
    issues,
    issueCount,
    digest: await sha256(text),
  };
}

/** Problems that depend on the chosen model, not just the file. */
export function modelIssues(batch: ParsedBatch, model: Model | undefined): string[] {
  const out: string[] = [];
  if (!model) return out;
  if (batch.model && batch.model !== model.id)
    out.push(`Rows ask for "${batch.model}". Pick that model or change the file.`);
  if (batch.largestRow > model.context)
    out.push(
      `The largest row needs about ${batch.largestRow.toLocaleString("en-US")} tokens, more than the ${model.context.toLocaleString("en-US")} token context of ${model.name}.`,
    );
  return out;
}

const TOPICS = [
  "My order arrived damaged and I would like a replacement before the weekend.",
  "I was charged twice for the same subscription this month.",
  "The app logs me out every time I switch between Wi-Fi and mobile data.",
  "Can I change the delivery address after the order has shipped?",
  "The invoice shows the wrong company name and VAT number.",
  "Password reset emails never arrive, I checked the spam folder.",
  "I want to cancel my plan but keep access until the end of the billing period.",
  "The export to CSV drops every row after the first thousand.",
];

function ticketRow(i: number, model: string) {
  const id = `ticket-${String(i + 1).padStart(5, "0")}`;
  const topic = TOPICS[i % TOPICS.length];
  return JSON.stringify({
    custom_id: id,
    method: "POST",
    url: "/v1/chat/completions",
    body: {
      model,
      messages: [
        { role: "system", content: "You summarise customer support tickets in one short line." },
        {
          role: "user",
          content: `Ticket ${id}. Customer wrote: "${topic}" They have been a customer for ${2 + (i % 7)} years and contacted support ${2 + (i % 4)} times this quarter. Summarise the request and the urgency in one line.`,
        },
      ],
      max_tokens: 48,
    },
  });
}

/** A ready-made example batch, so the flow can be tried without your own file. */
export function sampleBatch(rows = 2000, model = "llama-3.1-8b") {
  return Array.from({ length: rows }, (_, i) => ticketRow(i, model)).join("\n");
}

/** Rebuilds rows for a list of failed ids, so they can run again as a new job. */
export function retryBatch(ids: string[], model: string) {
  return ids
    .map((id) => {
      const m = /^ticket-(\d+)$/.exec(id);
      if (m) return ticketRow(Number(m[1]) - 1, model);
      return JSON.stringify({
        custom_id: id,
        method: "POST",
        url: "/v1/chat/completions",
        body: { model, messages: [{ role: "user", content: `Retry of row ${id}.` }], max_tokens: 64 },
      });
    })
    .join("\n");
}

const SUMMARIES = [
  "Damaged order, wants a replacement before the weekend. Urgency: high.",
  "Double charge on this month's subscription, asks for a refund. Urgency: high.",
  "Logged out when switching networks. Urgency: medium.",
  "Wants to change the address on a shipped order. Urgency: medium.",
  "Invoice has the wrong company name and VAT number. Urgency: medium.",
  "Password reset emails do not arrive. Urgency: high.",
  "Cancel the plan, keep access to the end of the period. Urgency: low.",
  "CSV export stops after 1,000 rows. Urgency: medium.",
];

/** Example model output for a row id. Only the example tickets get a real-looking summary. */
export function sampleOutput(id: string) {
  const m = /^ticket-(\d+)$/.exec(id);
  if (m) return SUMMARIES[(Number(m[1]) - 1) % SUMMARIES.length];
  return `Example output for ${id}. Outputs in the prototype are placeholders.`;
}

/** Template with two rows, offered as a download. */
export function templateBatch(model = "llama-3.1-8b") {
  return sampleBatch(2, model);
}

export function downloadText(name: string, text: string, type = "application/jsonl") {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
