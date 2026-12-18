"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { PILOT_JOB_LIMIT, WINDOWS_H } from "@/lib/dawnbid";
import { downloadText, MAX_ROWS, modelIssues, parseBatch, sampleBatch, templateBatch } from "@/lib/jsonl";
import { getModel, isStale, MODELS } from "@/lib/models";
import {
  clearDraft,
  estimateFor,
  formatMicro,
  parseMicro,
  REGIONS,
  short,
  updateDraft,
  useAppState,
  type Draft,
  type Region,
} from "@/lib/store";
import { FlowSteps, Loading, PageHead, Usdg } from "./ui";

function kib(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
}

/** Everything that blocks moving on, in the order a person should fix it. */
export function draftProblems(d: Draft, usdg: string): string[] {
  const out: string[] = [];
  if (!d.batch) return ["Add a batch file, use the example, or write one request."];
  if (d.batch.issueCount > 0) out.push(`Fix ${d.batch.issueCount} problem${d.batch.issueCount === 1 ? "" : "s"} in the file.`);
  out.push(...modelIssues(d.batch , getModel(d.model)));
  const b = parseMicro(d.budget);
  if (b === null || b <= BigInt(0)) out.push("Enter a budget in USDG, up to 6 decimals.");
  else if (b > PILOT_JOB_LIMIT) out.push("The pilot allows up to 25 USDG per job.");
  else if (b > BigInt(usdg)) out.push(`Your wallet has ${formatMicro(usdg)} USDG, less than this budget.`);
  return out;
}

export function NewBatch() {
  const s = useAppState();
  const router = useRouter();
  const d = s.draft;
  const [busy, setBusy] = useState<string | null>(null);
  const [editor, setEditor] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const budgetId = useId();

  if (!s.hydrated) return <Loading what="your draft" />;

  const model = getModel(d.model);
  const budget = parseMicro(d.budget);
  const estimate = d.batch ? estimateFor(d.model, d.windowH, d.batch.inputTokens, d.batch.maxOutputTokens) : null;
  const problems = draftProblems(d, s.usdg);
  const mIssues = d.batch ? modelIssues(d.batch , model) : [];

  async function loadText(name: string, text: string, source: Draft["source"]) {
    setBusy(name);
    const batch = await parseBatch(name, text);
    const patch: Partial<Draft> = { batch, source };
    // Rows name their model: pick it for the person when it is in the market.
    if (batch.model && getModel(batch.model) && !isStale(getModel(batch.model)!)) patch.model = batch.model;
    updateDraft(patch);
    setBusy(null);
  }

  async function onFile(f: File | undefined) {
    if (!f) return;
    if (!/\.jsonl$/i.test(f.name)) {
      updateDraft({
        batch: {
          fileName: f.name,
          bytes: f.size,
          rows: 0,
          model: null,
          inputTokens: 0,
          maxOutputTokens: 0,
          largestRow: 0,
          ids: [],
          preview: [],
          issues: [{ line: 0, message: "Upload a .jsonl file: one JSON request per line." }],
          issueCount: 1,
          digest: "",
        },
        source: "file",
      });
      return;
    }
    await loadText(f.name, await f.text(), "file");
  }

  const windowOk = model?.windows.includes(d.windowH);

  return (
    <div className="ap-page">
      <PageHead label="New batch" title="Describe the work" actions={<FlowSteps current={0} reachable={problems.length ? 0 : 2} />}>
        One model per file, 1 to {MAX_ROWS.toLocaleString("en-US")} rows. Text requests only during the
        pilot, and the winning provider can read your prompts, so leave out anything sensitive.
      </PageHead>

      <div className="nb-grid">
        <section className="card nb-source" aria-labelledby="nb-src">
          <div className="card-head">
            <h2 id="nb-src" className="nb-h">
              Batch file
            </h2>
            <div className="nb-links">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => downloadText("dawnbid-template.jsonl", templateBatch(d.model))}
              >
                Download template
              </button>
              {d.batch && (
                <button type="button" className="btn btn-ghost" onClick={() => clearDraft()}>
                  Remove
                </button>
              )}
            </div>
          </div>
          <div className="card-body ap-stack">
            {!d.batch && !editor && (
              <>
                <div
                  className={`nb-drop ${dragging ? "is-over" : ""}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    onFile(e.dataTransfer.files[0]);
                  }}
                >
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                    <path d="M12 16V4M7 9l5-5 5 5M5 20h14" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <p>
                    <strong>Drop a .jsonl file here</strong>
                    <br />
                    <span className="muted small">OpenAI Batch format, up to 50 MiB</span>
                  </p>
                  <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
                    Choose file
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".jsonl,application/jsonl"
                    className="sr-only"
                    tabIndex={-1}
                    onChange={(e) => onFile(e.target.files?.[0])}
                  />
                </div>
                <div className="nb-alt">
                  <button
                    type="button"
                    className="nb-alt-btn"
                    onClick={() => loadText("support-tickets.jsonl", sampleBatch(10000, d.model), "example")}
                    disabled={!!busy}
                  >
                    <span className="nb-alt-title">Use the example file</span>
                    <span className="small muted">10,000 support tickets to summarise, one line each</span>
                  </button>
                  <button type="button" className="nb-alt-btn" onClick={() => setEditor(true)}>
                    <span className="nb-alt-title">Write one request</span>
                    <span className="small muted">Try a single prompt without a file</span>
                  </button>
                </div>
                {busy && <p className="small muted" role="status">Checking {busy}…</p>}
              </>
            )}

            {!d.batch && editor && (
              <SingleRequest
                model={d.model}
                onCancel={() => setEditor(false)}
                onDone={async (text) => {
                  await loadText("single-request.jsonl", text, "editor");
                  setEditor(false);
                }}
              />
            )}

            {d.batch && <BatchSummary />}
          </div>
        </section>

        <section className="card nb-settings" aria-labelledby="nb-set">
          <div className="card-head">
            <h2 id="nb-set" className="nb-h">
              Model, budget and deadline
            </h2>
          </div>
          <div className="card-body ap-stack">
            <div className="field">
              <label htmlFor="nb-model">Model</label>
              <select
                id="nb-model"
                className="input"
                value={d.model}
                onChange={(e) => {
                  const m = getModel(e.target.value)!;
                  updateDraft({ model: m.id, windowH: m.windows.includes(d.windowH) ? d.windowH : m.windows[0] });
                }}
              >
                {MODELS.map((m) => (
                  <option key={m.id} value={m.id} disabled={isStale(m)}>
                    {m.name}
                    {isStale(m) ? " (stale rate)" : ""}
                  </option>
                ))}
              </select>
              {model && (
                <span className="help">
                  {Math.round(model.context / 1000)}k token context · {model.providersReady} providers ready ·{" "}
                  {model.regions.join(", ")}
                </span>
              )}
            </div>

            <div className="field">
              <span className="field-label" id="nb-win">
                Delivery window
              </span>
              <div className="seg nb-seg" role="radiogroup" aria-labelledby="nb-win">
                {WINDOWS_H.map((w) => {
                  const ok = model?.windows.includes(w);
                  return (
                    <button
                      key={w}
                      type="button"
                      role="radio"
                      aria-checked={d.windowH === w}
                      disabled={!ok}
                      title={ok ? undefined : `No ${w}h route for this model`}
                      onClick={() => updateDraft({ windowH: w })}
                    >
                      {w}h
                    </button>
                  );
                })}
              </div>
              <span className="help">
                {windowOk
                  ? `Results due ${d.windowH}h after funding. No delivery by then plus 1 hour refunds you.`
                  : "Pick a window this model supports."}
              </span>
            </div>

            <div className="field">
              <label htmlFor={budgetId}>Budget, the most you will pay</label>
              <div className="nb-money">
                <input
                  id={budgetId}
                  className="input"
                  inputMode="decimal"
                  value={d.budget}
                  aria-invalid={budget === null || (budget !== null && budget > PILOT_JOB_LIMIT)}
                  aria-describedby={`${budgetId}-h`}
                  onChange={(e) => updateDraft({ budget: e.target.value })}
                />
                <span className="nb-money-unit">USDG</span>
              </div>
              <span id={`${budgetId}-h`} className="help">
                {estimate !== null ? (
                  <>
                    Market estimate for this file: up to <strong className="num">{formatMicro(estimate)}</strong> USDG
                    at {d.windowH}h. Unused budget comes back. Pilot limit 25 USDG.
                  </>
                ) : (
                  "Locked in escrow when you fund. Unused budget comes back. Pilot limit 25 USDG."
                )}
              </span>
              {estimate !== null && budget !== null && budget < estimate && budget > BigInt(0) && (
                <span className="nb-warn small">
                  Below the market estimate. Providers may not bid, and then the full budget is refunded.{" "}
                  <button
                    type="button"
                    className="nb-inline"
                    onClick={() => updateDraft({ budget: formatMicro(estimate).replace(/,/g, "") })}
                  >
                    Use {formatMicro(estimate)}
                  </button>
                </span>
              )}
            </div>

            <fieldset className="nb-fieldset">
              <legend className="field-label">Provider regions</legend>
              <div className="nb-checks">
                {REGIONS.map((r) => (
                  <label key={r} className="nb-check">
                    <input
                      type="checkbox"
                      checked={d.regions.includes(r)}
                      onChange={(e) =>
                        updateDraft({
                          regions: e.target.checked ? [...d.regions, r] : d.regions.filter((x: Region) => x !== r),
                        })
                      }
                    />
                    {r}
                  </label>
                ))}
              </div>
              <span className="help">{d.regions.length ? `Only ${d.regions.join(", ")} providers can win.` : "Any region can win."}</span>
            </fieldset>

            <label className="nb-switch">
              <input
                type="checkbox"
                role="switch"
                checked={d.allowReplace}
                onChange={(e) => updateDraft({ allowReplace: e.target.checked })}
              />
              <span>
                <span className="nb-switch-title">Allow a replacement provider</span>
                <span className="help">
                  If the winner stops renewing its leases, the next eligible bidder finishes the remaining rows at its own bid.
                </span>
              </span>
            </label>
          </div>
        </section>
      </div>

      <div className="nb-footer card">
        <div className="nb-footer-copy">
          {problems.length ? (
            <ul className="nb-problems">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : (
            <p>
              Ready. Next, compare all six delivery windows for{" "}
              <strong>{d.batch!.rows.toLocaleString("en-US")} rows</strong> with a budget of{" "}
              <Usdg micro={budget!} />.
            </p>
          )}
          {mIssues.length > 0 && <span className="sr-only">{mIssues.join(" ")}</span>}
        </div>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          disabled={problems.length > 0}
          onClick={() => router.push("/app/new/compare")}
        >
          Compare windows
        </button>
      </div>
    </div>
  );
}

function BatchSummary() {
  const s = useAppState();
  const d = s.draft;
  const b = d.batch!;
  const model = getModel(d.model);
  const ctxPct = model ? Math.min(100, (b.largestRow / model.context) * 100) : 0;
  const mIssues = modelIssues(b , model);

  return (
    <div className="ap-stack">
      <div className="nb-file">
        <span className="nb-file-icon mono" aria-hidden="true">
          JSONL
        </span>
        <div className="nb-file-text">
          <span className="nb-file-name">{b.fileName}</span>
          <span className="small muted num">
            {b.rows.toLocaleString("en-US")} rows · {kib(b.bytes)}
            {b.digest && (
              <>
                {" "}
                · sha256 <span className="mono">{short(b.digest, 8, 6)}</span>
              </>
            )}
          </span>
        </div>
        {b.issueCount === 0 && mIssues.length === 0 ? (
          <span className="chip chip-success">
            <span className="dot" aria-hidden="true" />
            Valid
          </span>
        ) : (
          <span className="chip chip-danger">
            {b.issueCount + mIssues.length} problem{b.issueCount + mIssues.length === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {b.issueCount > 0 && (
        <div className="nb-issues" role="alert">
          <p className="small">
            <strong>Fix these lines and upload again.</strong>{" "}
            {b.issueCount > b.issues.length && `Showing the first ${b.issues.length} of ${b.issueCount}.`}
          </p>
          <ul>
            {b.issues.map((i, n) => (
              <li key={n}>
                <span className="mono">{i.line ? `Line ${i.line}` : "File"}</span>
                {i.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      {mIssues.length > 0 && (
        <div className="nb-issues" role="alert">
          <ul>
            {mIssues.map((m) => (
              <li key={m}>
                <span className="mono">Model</span>
                {m}
              </li>
            ))}
          </ul>
        </div>
      )}

      {b.rows > 0 && (
        <dl className="nb-stats">
          <div>
            <dt>Input tokens, estimated</dt>
            <dd className="num">{b.inputTokens.toLocaleString("en-US")}</dd>
          </div>
          <div>
            <dt>Max output tokens</dt>
            <dd className="num">{b.maxOutputTokens.toLocaleString("en-US")}</dd>
          </div>
          <div className="nb-ctx">
            <dt>Largest row vs context</dt>
            <dd>
              <span className="num">
                {b.largestRow.toLocaleString("en-US")} / {model ? model.context.toLocaleString("en-US") : "?"}
              </span>
              <span className="nb-bar" aria-hidden="true">
                <span style={{ width: `${Math.max(2, ctxPct)}%` }} className={ctxPct >= 100 ? "is-over" : ""} />
              </span>
            </dd>
          </div>
        </dl>
      )}

      {b.preview.length > 0 && (
        <div className="nb-preview">
          <p className="label">Sample rows</p>
          <ol>
            {b.preview.map((p) => (
              <li key={p.id}>
                <span className="mono small">{p.id}</span>
                <span className="nb-prompt">{p.prompt}</span>
                <span className="small muted num">max_tokens {p.maxTokens}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function SingleRequest({
  model,
  onCancel,
  onDone,
}: {
  model: string;
  onCancel: () => void;
  onDone: (jsonl: string) => void;
}) {
  const [system, setSystem] = useState("");
  const [prompt, setPrompt] = useState("");
  const [max, setMax] = useState("256");
  const [err, setErr] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(max);
    if (!prompt.trim()) return setErr("Write a prompt.");
    if (!Number.isInteger(n) || n < 1 || n > 8192) return setErr("Max output tokens must be a whole number from 1 to 8,192.");
    const messages = [
      ...(system.trim() ? [{ role: "system", content: system.trim() }] : []),
      { role: "user", content: prompt.trim() },
    ];
    onDone(
      JSON.stringify({
        custom_id: "request-1",
        method: "POST",
        url: "/v1/chat/completions",
        body: { model, messages, max_tokens: n },
      }),
    );
  }

  return (
    <form className="ap-stack" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="sr-sys">System message, optional</label>
        <input id="sr-sys" className="input" value={system} onChange={(e) => setSystem(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="sr-prompt">Prompt</label>
        <textarea
          id="sr-prompt"
          className="input nb-textarea"
          rows={5}
          value={prompt}
          aria-invalid={!!err && !prompt.trim()}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Text only. Do not include personal or secret data."
        />
      </div>
      <div className="field nb-max">
        <label htmlFor="sr-max">Max output tokens</label>
        <input id="sr-max" className="input" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} />
      </div>
      {err && (
        <p className="field-error" role="alert">
          {err}
        </p>
      )}
      <div className="ap-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          Use this request
        </button>
      </div>
    </form>
  );
}
