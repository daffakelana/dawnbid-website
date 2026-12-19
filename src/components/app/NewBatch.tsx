"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { PILOT_JOB_LIMIT, WINDOWS_H } from "@/lib/dawnbid";
import { downloadText, MAX_ROWS, modelIssues, parseBatch, sampleBatch, templateBatch } from "@/lib/jsonl";
import { formatRate, getModel, isStale, MODELS, WINDOW_FACTOR } from "@/lib/models";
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
import { CopyText, Facts, FlowSteps, Icon, Kv, Loading, PageHead, Still, Usdg, type IconName } from "./ui";

function kib(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
}

const n = (v: number) => v.toLocaleString("en-US");

/** "1 row", "10,000 rows". */
export const rowWord = (v: number) => `${n(v)} ${v === 1 ? "row" : "rows"}`;

/** A key/value label led by an icon. Shared by the three flow screens. */
export function K({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <span className="nb-k">
      <Icon name={icon} />
      {children}
    </span>
  );
}

/** Everything that blocks moving on, in the order a person should fix it. */
export function draftProblems(d: Draft, usdg: string): string[] {
  const out: string[] = [];
  if (!d.batch) return ["Add a file, the example, or one request."];
  if (d.batch.issueCount > 0) out.push(`Fix ${d.batch.issueCount} problem${d.batch.issueCount === 1 ? "" : "s"} in the file.`);
  out.push(...modelIssues(d.batch, getModel(d.model)));
  const b = parseMicro(d.budget);
  if (b === null || b <= BigInt(0)) out.push("Enter a budget, up to 6 decimals.");
  else if (b > PILOT_JOB_LIMIT) out.push("Pilot max is 25 USDG a job.");
  else if (b > BigInt(usdg)) out.push(`Wallet has ${formatMicro(usdg)} USDG, below this budget.`);
  return out;
}

/** One block of the form: a column-wide hairline, a two-tone h2, an optional aside. */
function Block({ id, title, dim, aside, children }: { id: string; title: string; dim?: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="nb-block" aria-labelledby={id}>
      <div className="ap-sec-head">
        <h2 id={id} className="ap-h2">
          {title}
          {dim && (
            <>
              {" "}
              <span className="dim">{dim}</span>
            </>
          )}
        </h2>
        {aside && <div className="ap-sec-aside">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

export function NewBatch() {
  const s = useAppState();
  const router = useRouter();
  const d = s.draft;
  const [busy, setBusy] = useState<string | null>(null);
  const [editor, setEditor] = useState(false);
  const budgetId = useId();
  const exampleAsked = useRef(false);

  // The landing page links here with ?example=1: load the example file once,
  // unless a file is already in the draft, then drop the flag from the URL.
  useEffect(() => {
    if (!s.hydrated || exampleAsked.current) return;
    exampleAsked.current = true;
    if (new URLSearchParams(window.location.search).get("example") !== "1") return;
    router.replace("/app/new");
    if (s.draft.batch) return;
    const m = getModel(s.draft.model);
    const windowH = m && !m.windows.includes(s.draft.windowH) ? m.windows[0] : s.draft.windowH;
    parseBatch("support-tickets.jsonl", sampleBatch(10000, s.draft.model)).then((batch) =>
      updateDraft({ batch, source: "example", windowH }),
    );
  }, [s.hydrated, s.draft.batch, s.draft.model, s.draft.windowH, router]);

  if (!s.hydrated) return <Loading what="your draft" />;

  const model = getModel(d.model);
  const budget = parseMicro(d.budget);
  const estimate = d.batch && d.batch.rows > 0 ? estimateFor(d.model, d.windowH, d.batch.inputTokens, d.batch.maxOutputTokens) : null;
  const problems = draftProblems(d, s.usdg);
  const windowOk = !!model?.windows.includes(d.windowH);
  const budgetBad = budget === null || budget <= BigInt(0) || budget > PILOT_JOB_LIMIT;
  const belowEstimate = estimate !== null && budget !== null && budget > BigInt(0) && budget < estimate;
  const f = WINDOW_FACTOR[d.windowH];

  async function loadText(name: string, text: string, source: Draft["source"]) {
    setBusy(name);
    const batch = await parseBatch(name, text);
    const patch: Partial<Draft> = { batch, source };
    // Rows name their model: pick it for the person when it is in the market.
    const named = batch.model ? getModel(batch.model) : undefined;
    if (named && !isStale(named)) {
      patch.model = named.id;
      if (!named.windows.includes(d.windowH)) patch.windowH = named.windows[0];
    }
    updateDraft(patch);
    setBusy(null);
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!/\.jsonl$/i.test(file.name)) {
      updateDraft({
        batch: {
          fileName: file.name,
          bytes: file.size,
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
    await loadText(file.name, await file.text(), "file");
  }

  return (
    <div className="ap-page">
      <PageHead title="New batch" actions={<FlowSteps current={0} reachable={problems.length ? 0 : 2} />} />

      <div className="ap-sec nb-body">
        <div className="ap-cols">
          <div className="nb-main">
            <Block
              id="nb-src"
              title="Batch file"
              dim="OpenAI Batch format"
              aside={
                <>
                  <button
                    type="button"
                    className="ap-link nb-ilink"
                    onClick={() => downloadText("dawnbid-template.jsonl", templateBatch(d.model))}
                  >
                    <Icon name="download" />
                    Template
                  </button>
                  {d.batch && (
                    <button type="button" className="lp-btn lp-btn-sm" onClick={() => clearDraft()}>
                      <Icon name="x" />
                      Remove
                    </button>
                  )}
                </>
              }
            >
              {!d.batch && !editor && (
                <Pick
                  busy={busy}
                  onFile={onFile}
                  onExample={() => loadText("support-tickets.jsonl", sampleBatch(10000, d.model), "example")}
                  onEditor={() => setEditor(true)}
                />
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
            </Block>

            <Block id="nb-model" title="Model">
              <div className="nb-model">
                <div className="field">
                  <label htmlFor="nb-model-pick" className="sr-only">
                    Model
                  </label>
                  <select
                    id="nb-model-pick"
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
                </div>
                {model && (
                  <Kv
                    className="nb-kv2"
                    rows={[
                      { k: <K icon="cpu">Revision</K>, v: <span className="ap-id">{model.revision}</span> },
                      {
                        k: <K icon="coins">Per 1M, {d.windowH} h</K>,
                        v: (
                          <span className="num">
                            {formatRate(model.rateIn * f)} in · {formatRate(model.rateOut * f)} out
                          </span>
                        ),
                      },
                      { k: <K icon="rows">Context</K>, v: <span className="num">{n(model.context)} tokens</span> },
                      { k: <K icon="globe">Regions</K>, v: model.regions.join(", ") },
                      { k: <K icon="server">Providers</K>, v: <span className="num">{model.providersReady} ready</span> },
                      {
                        k: <K icon="calendar">On time, 30 d</K>,
                        v: (
                          <span className="num">
                            {model.onTime30d}% of {n(model.tasks30d)}
                            {model.tasks30d < 10 && <span className="dim">, limited history</span>}
                          </span>
                        ),
                      },
                    ]}
                  />
                )}
              </div>
            </Block>

            <Block id="nb-terms" title="Deadline and budget">
              <div className="ap-form">
                <div className="field">
                  <span className="field-label nb-k" id="nb-win">
                    <Icon name="clock" />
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
                          title={ok ? undefined : `No ${w} h route for this model`}
                          onClick={() => updateDraft({ windowH: w })}
                        >
                          {w} h
                        </button>
                      );
                    })}
                  </div>
                  {!windowOk && <span className="field-error">No route for {d.windowH} h. Pick another.</span>}
                </div>

                <div className="field">
                  <label htmlFor={budgetId} className="nb-k">
                    <Icon name="lock" />
                    Max budget
                  </label>
                  <div className="nb-money">
                    <div className="ap-input-unit nb-money-in">
                      <input
                        id={budgetId}
                        className="input"
                        inputMode="decimal"
                        autoComplete="off"
                        value={d.budget}
                        aria-invalid={budgetBad}
                        aria-describedby={`${budgetId}-h`}
                        onChange={(e) => updateDraft({ budget: e.target.value })}
                      />
                      <span className="unit">USDG</span>
                    </div>
                    <div className="nb-money-side">
                      <span className="ap-label">Estimate, {d.windowH} h</span>
                      {estimate !== null ? (
                        <span className="nb-money-est">
                          Up to <Usdg micro={estimate} />
                        </span>
                      ) : (
                        <span className="nb-money-est is-none">Needs a file</span>
                      )}
                    </div>
                  </div>
                  <span id={`${budgetId}-h`} className="help">
                    Pilot max 25 USDG a job.
                  </span>
                </div>

                {belowEstimate && (
                  <div className="ap-alert is-warn" role="status">
                    <Icon name="warning" />
                    <span>
                      Below the estimate. Bids may not come.{" "}
                      <button
                        type="button"
                        className="ap-link"
                        onClick={() => updateDraft({ budget: formatMicro(estimate!).replace(/,/g, "") })}
                      >
                        Use {formatMicro(estimate!)}
                      </button>
                    </span>
                  </div>
                )}
              </div>
            </Block>

            <Block id="nb-who" title="Limits" dim="optional">
              <div className="ap-form">
                <fieldset className="ap-fieldset">
                  <legend className="nb-k">
                    <Icon name="globe" />
                    Regions
                  </legend>
                  <div className="nb-checks">
                    {REGIONS.map((r) => (
                      <label key={r} className="ap-check">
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
                  <span className="help">None ticked: any region.</span>
                </fieldset>

                <label className="ap-check nb-switch">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={d.allowReplace}
                    onChange={(e) => updateDraft({ allowReplace: e.target.checked })}
                  />
                  <span>
                    <span className="nb-switch-title">Allow a replacement provider</span>
                    <span className="help">If the winner stalls, another provider finishes at the same rate or lower. It can read those rows.</span>
                  </span>
                </label>
              </div>
            </Block>
          </div>

          <aside className="ap-side" aria-labelledby="nb-sum">
            <div className="ap-box nb-sum">
              <div className="ap-box-head">
                <h2 id="nb-sum" className="ap-h3">
                  Your batch
                </h2>
                <span className="ap-note">Autosaved</span>
              </div>
              <Kv
                rows={[
                  { k: <K icon="rows">Rows</K>, v: d.batch ? <span className="num">{n(d.batch.rows)}</span> : <span className="dim">None</span> },
                  { k: <K icon="cpu">Model</K>, v: model?.name ?? d.model },
                  { k: <K icon="clock">Window</K>, v: <span className="num">{d.windowH} h</span> },
                  { k: <K icon="coins">Estimate</K>, v: estimate !== null ? <Usdg micro={estimate} /> : <span className="dim">Needs a file</span> },
                  {
                    k: <K icon="lock">Budget</K>,
                    v: budget !== null && !budgetBad ? <Usdg micro={budget} /> : <span className="dim">Not set</span>,
                  },
                ]}
                total
              />
              {problems.length > 0 && (
                <ul className="nb-todo" aria-label="Still to do">
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                className="lp-btn lp-btn-primary lp-btn-lg nb-go"
                disabled={problems.length > 0}
                onClick={() => router.push("/app/new/compare")}
              >
                Compare windows
                <Icon name="chevronRight" />
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

/** No file yet: drop or choose one, or take one of the two shortcuts. */
function Pick({
  busy,
  onFile,
  onExample,
  onEditor,
}: {
  busy: string | null;
  onFile: (f: File | undefined) => void;
  onExample: () => void;
  onEditor: () => void;
}) {
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className="ap-stack">
      <div
        className={`nb-drop${over ? " is-over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          onFile(e.dataTransfer.files[0]);
        }}
      >
        <Still name="batch-file" className="nb-drop-art" />
        <div className="nb-drop-copy">
          <p className="nb-drop-title">Drop a .jsonl file</p>
          <p className="ap-note num">50 MiB · {n(MAX_ROWS)} rows · 256 KiB a line</p>
        </div>
        <button type="button" className="lp-btn" onClick={() => fileRef.current?.click()}>
          <Icon name="upload" />
          Choose file
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".jsonl,application/jsonl"
          aria-label="Batch file, .jsonl"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </div>

      <ul className="nb-alts">
        <li>
          <span className="nb-k">
            <Icon name="file" />
            <span>
              <span className="nb-alt-title">Example file</span>
              <span className="ap-note num">{n(10000)} support tickets</span>
            </span>
          </span>
          <button type="button" className="lp-btn lp-btn-sm" onClick={onExample} disabled={!!busy}>
            Use example
          </button>
        </li>
        <li>
          <span className="nb-k">
            <Icon name="edit" />
            <span>
              <span className="nb-alt-title">One request</span>
              <span className="ap-note">No file needed</span>
            </span>
          </span>
          <button type="button" className="lp-btn lp-btn-sm" onClick={onEditor}>
            Write one
          </button>
        </li>
      </ul>
      {busy && (
        <p className="ap-loading" role="status">
          <span className="ap-spinner" aria-hidden="true" />
          Checking {busy}
        </p>
      )}
    </div>
  );
}

function BatchSummary() {
  const s = useAppState();
  const d = s.draft;
  const b = d.batch!;
  const model = getModel(d.model);
  const ctxPct = model ? Math.min(100, (b.largestRow / model.context) * 100) : 0;
  const mIssues = modelIssues(b, model);
  const total = b.issueCount + mIssues.length;

  return (
    <div className="ap-stack nb-file-wrap">
      <div className="nb-file">
        <Still name="batch-file" className="nb-file-art" />
        <div className="nb-file-text">
          <span className="nb-file-name">{b.fileName}</span>
          <span className="ap-note num">
            {kib(b.bytes)}
            {d.source === "example" && " · example"}
          </span>
          {b.digest && <CopyText value={b.digest} display={`sha256 ${short(b.digest, 8, 6)}`} label="file digest" />}
        </div>
        {total === 0 ? (
          <span className="nb-state is-ok">
            <span className="dot" aria-hidden="true" />
            Valid
          </span>
        ) : (
          <span className="nb-state is-bad">
            <span className="dot" aria-hidden="true" />
            {total} problem{total === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {b.issueCount > 0 && (
        <div className="ap-alert is-bad nb-issues" role="alert">
          <Icon name="warning" />
          <div>
            <p>
              <strong>Fix and upload again.</strong>{" "}
              {b.issueCount > b.issues.length && `First ${b.issues.length} of ${n(b.issueCount)}.`}
            </p>
            <ul>
              {b.issues.map((i, k) => (
                <li key={k}>
                  <span className="ap-id">{i.line ? `Line ${n(i.line)}` : "File"}</span>
                  <span>{i.message}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {mIssues.length > 0 && (
        <div className="ap-alert is-bad nb-issues" role="alert">
          <Icon name="warning" />
          <ul>
            {mIssues.map((m) => (
              <li key={m}>
                <span className="ap-id">Model</span>
                <span>{m}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {b.rows > 0 && (
        <>
          <Facts
            className="nb-facts"
            items={[
              { k: "Rows", v: n(b.rows) },
              { k: "Input tokens, est.", v: n(b.inputTokens) },
              { k: "Max output", v: n(b.maxOutputTokens) },
            ]}
          />
          <div className="nb-ctx">
            <div className="nb-ctx-top">
              <span className="ap-label">Largest row vs context</span>
              <span className="num nb-ctx-v">
                {n(b.largestRow)} <span className="dim">/ {model ? n(model.context) : "?"}</span>
              </span>
            </div>
            <div
              className={`ap-meter${ctxPct >= 100 ? " is-over" : " is-brand"}`}
              role="meter"
              aria-label="Largest row against the model context"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(ctxPct)}
            >
              <span style={{ width: `${Math.max(2, ctxPct)}%` }} />
            </div>
          </div>
        </>
      )}

      {b.preview.length > 0 && (
        <div className="ap-ink nb-preview">
          <div className="ap-ink-head">
            <span>Sample rows</span>
            <span className="num">
              {b.preview.length} of {n(b.rows)}
            </span>
          </div>
          <ol className="ap-ink-body nb-preview-list">
            {b.preview.map((p) => (
              <li key={p.id}>
                <span className="nb-pv-id">{p.id}</span>
                <span className="nb-pv-prompt">
                  {p.prompt}
                  {p.prompt.length >= 160 && "…"}
                </span>
                <span className="nb-pv-max">max_tokens {p.maxTokens}</span>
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
    const v = Number(max);
    if (!prompt.trim()) return setErr("Write a prompt.");
    if (!Number.isInteger(v) || v < 1 || v > 4096) return setErr("Use a whole number, 1 to 4,096.");
    const messages = [
      ...(system.trim() ? [{ role: "system", content: system.trim() }] : []),
      { role: "user", content: prompt.trim() },
    ];
    onDone(
      JSON.stringify({
        custom_id: "request-1",
        method: "POST",
        url: "/v1/chat/completions",
        body: { model, messages, max_tokens: v },
      }),
    );
  }

  return (
    <form className="ap-box ap-form nb-editor" onSubmit={submit} noValidate>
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
          onChange={(e) => {
            setPrompt(e.target.value);
            setErr(null);
          }}
          placeholder="Text only. No private data."
        />
      </div>
      <div className="field nb-max">
        <label htmlFor="sr-max">Max output tokens</label>
        <input
          id="sr-max"
          className="input"
          inputMode="numeric"
          value={max}
          onChange={(e) => {
            setMax(e.target.value);
            setErr(null);
          }}
        />
        <span className="help">1 to 4,096</span>
      </div>
      {err && (
        <p className="field-error" role="alert">
          {err}
        </p>
      )}
      <div className="ap-actions is-end">
        <button type="button" className="lp-btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="lp-btn lp-btn-primary">
          Use request
        </button>
      </div>
    </form>
  );
}
