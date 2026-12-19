"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { Dialog, Empty, Icon, Kv, Meta, PageHead, Section } from "@/components/app/ui";
import { Secret, maskSecret } from "@/components/dev/Secret";
import { getModel, MODELS } from "@/lib/models";
import { REGIONS, short, type Region } from "@/lib/store";
import {
  issueToken,
  newPoolDraft,
  poolHealth,
  poolSteps,
  PROVIDER_ADDRESS,
  removePool,
  resetProviderExample,
  restartRunner,
  RETENTION,
  revokeCredential,
  runBenchmark,
  startProviderEmpty,
  submitApplication,
  utcDay,
  type Pool,
  type Precision,
  type ProviderState,
} from "@/lib/provider";
import { OfferEditor } from "./Offers";
import { modelName, n, Note, ProviderGate, ProviderNav, useProviderView, Word } from "./shared";

export function ProviderSetup() {
  const { s, ready } = useProviderView();
  const [openId, setOpenId] = useState<string | null>(null);
  const draft = s.pools.find((p) => p.stage === "draft");
  return (
    <>
      <PageHead
        title="Setup"
        context="Six steps per pool."
        actions={
          ready ? (
            <button
              type="button"
              className="lp-btn lp-btn-primary"
              onClick={() => setOpenId(draft ? draft.id : newPoolDraft())}
            >
              <Icon name={draft ? "chevronRight" : "plus"} />
              {draft ? "Continue application" : "Add a pool"}
            </button>
          ) : undefined
        }
      />
      <ProviderNav />
      <ProviderGate what="setup">
        <Body openId={openId} setOpenId={setOpenId} />
      </ProviderGate>
    </>
  );
}

function Body({ openId, setOpenId }: { openId: string | null; setOpenId: (id: string | null) => void }) {
  const { s, now } = useProviderView();
  const [revoking, setRevoking] = useState<string | null>(null);
  const rv = revoking ? s.pools.find((p) => p.id === revoking) : undefined;
  // Open the pool the person picked, else the first one that still has a step to do.
  const unfinished = s.pools.find((p) => poolSteps(s, p, now).some((st) => st.state === "now" || st.state === "wait"));
  const active = openId === "__none" ? null : (openId && s.pools.find((p) => p.id === openId)) || unfinished || null;

  return (
    <>
      <Section id="pd-pools" title="Your pools" aside={s.pools.length ? `${s.pools.length} ${s.pools.length === 1 ? "pool" : "pools"}` : undefined}>
        {s.pools.length === 0 ? (
          <Empty
            art="provider-rack"
            title="Start with one pool"
            action={
              <button type="button" className="lp-btn lp-btn-primary" onClick={() => setOpenId(newPoolDraft())}>
                Add a pool
              </button>
            }
          >
            One pool is a set of GPUs serving one model.
          </Empty>
        ) : (
          <ul className="pd-pools">
            {s.pools.map((p) => {
              const steps = poolSteps(s, p, now);
              const isOpen = active?.id === p.id;
              return (
                <li key={p.id} className={isOpen ? "is-open" : undefined}>
                  <div>
                    <p className="pd-pool-name">{p.name || "New pool"}</p>
                    {p.stage === "draft" ? (
                      <span className="pd-sub">Not sent</span>
                    ) : (
                      <span className="pd-metas pd-sub">
                        <Meta icon="server" label="Hardware">
                          {p.hardware}
                        </Meta>
                        <Meta icon="cpu" label="Model">
                          {modelName(p.modelId)}
                        </Meta>
                        <Meta icon="globe" label="Region">
                          {p.region}
                        </Meta>
                      </span>
                    )}
                  </div>
                  <ol className="pd-steps" aria-label={`Setup of ${p.name || "new pool"}`}>
                    {steps.map((st) => (
                      <li key={st.id} className={`is-${st.state}`}>
                        <span className="pd-step" aria-current={st.state === "now" ? "step" : undefined}>
                          <span className="pd-step-name">{st.id}</span>
                          <span className="pd-step-word">{st.word}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                  <div className="ap-actions is-end">
                    <button
                      type="button"
                      className="lp-btn lp-btn-sm"
                      aria-expanded={isOpen}
                      aria-controls={`panel-${p.id}`}
                      onClick={() => setOpenId(isOpen ? "__none" : p.id)}
                    >
                      {isOpen ? "Close" : steps.some((st) => st.state === "now") ? "Continue" : "Details"}
                    </button>
                  </div>
                  {isOpen && (
                    <div className="pd-panel" id={`panel-${p.id}`}>
                      <Panel s={s} p={p} now={now} onRevoke={() => setRevoking(p.id)} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section id="pd-runner" title="The runner">
        <div className="ap-two">
          <Kv
            rows={[
              { k: <Meta icon="lock">Connection</Meta>, v: "Outbound TLS, no open ports" },
              { k: <Meta icon="key">Identity</Meta>, v: "Revocable machine credential" },
              { k: <Meta icon="server">Secrets</Meta>, v: "Stay on your host" },
            ]}
          />
          <Kv
            rows={[
              { k: <Meta icon="pulse">Heartbeat</Meta>, v: "Every 15 s" },
              { k: <Meta icon="search">Probe</Meta>, v: "Every 5 min" },
              { k: <Meta icon="shield">May do</Meta>, v: "Claim work, sign usage" },
            ]}
          />
        </div>
      </Section>

      <Section id="pd-example" title="Example data">
        <div className="ap-stack">
          <div className="ap-actions">
            <button type="button" className="lp-btn" onClick={() => resetProviderExample()}>
              <Icon name="retry" />
              Load example operator
            </button>
            <button type="button" className="lp-btn" onClick={() => startProviderEmpty()}>
              Start empty
            </button>
          </div>
        </div>
      </Section>

      <Dialog open={!!rv} onClose={() => setRevoking(null)} title="Revoke the machine credential?">
        <div className="ap-stack">
          <p className="ap-p">{rv?.name} stops at once and gets no new awards. Reconnect with a new token.</p>
          <div className="ap-actions is-end">
            <button type="button" className="lp-btn" onClick={() => setRevoking(null)}>
              Keep it
            </button>
            <button
              type="button"
              className="lp-btn lp-btn-danger"
              onClick={() => {
                if (rv) revokeCredential(rv.id);
                setRevoking(null);
              }}
            >
              Revoke credential
            </button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

function Panel({ s, p, now, onRevoke }: { s: ProviderState; p: Pool; now: number; onRevoke: () => void }) {
  const offer = s.offers.find((o) => o.poolId === p.id);
  const [published, setPublished] = useState(false);
  switch (p.stage) {
    case "draft":
      return <ApplyForm p={p} />;
    case "applied":
    case "token":
      return <Connect p={p} />;
    case "connected":
      return <Bench p={p} />;
    case "benchmarking":
      return (
        <div className="ap-box">
          <Waiting>Running format, context and token tests</Waiting>
        </div>
      );
    case "review":
      return <Results p={p} waiting />;
  }
  if (s.bondTotal <= 0) {
    return (
      <div className="ap-box ap-stack">
        <Results p={p} />
        <div className="ap-alert is-warn">
          <div>
            <strong>Deposit a bond next.</strong>
          </div>
        </div>
        <div className="ap-actions">
          <Link className="lp-btn lp-btn-primary" href="/app/provider/bond">
            <Icon name="shield" />
            Deposit USDG
          </Link>
        </div>
      </div>
    );
  }
  if (!offer) {
    return (
      <div className="ap-box ap-stack">
        <h3 className="ap-h3">Publish rates for {p.name}</h3>
        <OfferEditor s={s} now={now} offerId={null} poolId={p.id} onDone={() => setPublished(true)} />
      </div>
    );
  }
  const h = poolHealth(p, now);
  return (
    <div className="ap-box ap-stack">
      {published && (
        <div className="ap-alert is-good" role="status">
          <div>
            <strong>Offer published.</strong> {p.name} now bids.
          </div>
        </div>
      )}
      <div className="ap-two">
        <Results p={p} />
        <Kv
          rows={[
            { k: "Status", v: <Word tone={h.tone}>{h.word}</Word> },
            { k: <Meta icon="key">Credential</Meta>, v: p.credential ? <span className="ap-id">{short(p.credential, 7, 4)}</span> : "Revoked" },
            { k: <Meta icon="calendar">Issued</Meta>, v: p.credentialAt ? utcDay(p.credentialAt) : "None" },
            { k: <Meta icon="file">Retention</Meta>, v: RETENTION.find((r) => r.id === p.retention)?.label ?? p.retention },
          ]}
        />
      </div>
      <div className="ap-actions">
        <Link className="lp-btn" href="/app/provider">
          <Icon name="pulse" />
          Health
        </Link>
        <Link className="lp-btn" href="/app/provider/offers">
          <Icon name="edit" />
          Edit rates
        </Link>
        {!h.ready && p.credential && (
          <button type="button" className="lp-btn" onClick={() => restartRunner(p.id)}>
            <Icon name="retry" />
            Restart runner
          </button>
        )}
        {p.credential && (
          <button type="button" className="lp-btn lp-btn-danger" onClick={onRevoke}>
            Revoke credential
          </button>
        )}
      </div>
    </div>
  );
}

function Results({ p, waiting = false }: { p: Pool; waiting?: boolean }) {
  if (!p.bench) return null;
  return (
    <div className="ap-stack-sm">
      <h3 className="ap-h3">Benchmark</h3>
      <Kv
        rows={[
          { k: "Test version", v: p.bench.version },
          { k: <Meta icon="clock">First output</Meta>, v: `${p.bench.ttftMs} ms` },
          { k: <Meta icon="pulse">Throughput</Meta>, v: `${n(p.bench.tps)} tokens/s` },
          { k: <Meta icon="warning">Error rate</Meta>, v: `${p.bench.errorPct.toFixed(1)}%` },
          {
            k: <Meta icon="gavel">Decision</Meta>,
            v: waiting ? <Word tone="warn">In review</Word> : <Word>Approved {utcDay(p.stageAt)}</Word>,
          },
        ]}
      />
      {waiting && <Waiting>Waiting for the operator</Waiting>}
    </div>
  );
}

function Connect({ p }: { p: Pool }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const token = p.token;
  const cmd = (t: string) => `docker run -d --name dawnbid-runner \\
  -e DAWNBID_ENROLL_TOKEN=${t} \\
  -e MODEL_ENDPOINT=http://127.0.0.1:8000/v1 \\
  dawnbid/runner`;
  return (
    <div className="ap-box ap-stack">
      <h3 className="ap-h3">Connect the runner</h3>
      {!token ? (
        <div className="ap-actions">
          <button type="button" className="lp-btn lp-btn-primary" onClick={() => issueToken(p.id)}>
            <Icon name="key" />
            Issue enrollment token
          </button>
        </div>
      ) : (
        <>
          <div className="field">
            <span className="field-label pd-metas">
              Enrollment token
              <Meta icon="clock" label="Expires in">
                1 h, one use
              </Meta>
            </span>
            <Secret value={token} label="enrollment token" />
          </div>
          <div className="ap-ink">
            <div className="ap-ink-head">
              <span>Example command, image not published</span>
              <span className="pd-ink-actions">
                <button
                  type="button"
                  className="pd-ink-btn pd-ink-icon"
                  aria-pressed={shown}
                  aria-label={shown ? "Hide token" : "Show token"}
                  title={shown ? "Hide token" : "Show token"}
                  onClick={() => setShown(!shown)}
                >
                  <Icon name={shown ? "eyeOff" : "eye"} />
                </button>
                <button
                  type="button"
                  className="pd-ink-btn pd-ink-icon"
                  aria-label={copied ? "Command copied" : "Copy command"}
                  title="Copy command"
                  onClick={() => navigator.clipboard?.writeText(cmd(token)).then(() => setCopied(true), () => setCopied(false))}
                >
                  <Icon name={copied ? "check" : "copy"} />
                </button>
              </span>
            </div>
            <div className="ap-ink-body">
              <pre>{cmd(shown ? token : maskSecret(token))}</pre>
            </div>
          </div>
          <Waiting>Waiting for the first heartbeat</Waiting>
        </>
      )}
    </div>
  );
}

function Bench({ p }: { p: Pool }) {
  const m = getModel(p.modelId);
  return (
    <div className="ap-box ap-stack">
      <h3 className="ap-h3">Benchmark {p.name}</h3>
      <Word>Runner connected</Word>
      <Kv
        rows={[
          { k: <Meta icon="file">Format</Meta>, v: "One result per custom_id" },
          { k: <Meta icon="rows">Context</Meta>, v: `Up to ${n(m?.context ?? 0)} tokens` },
          { k: <Meta icon="check">Token count</Meta>, v: "Must match the tokenizer" },
        ]}
      />
      <div className="ap-actions">
        <button type="button" className="lp-btn lp-btn-primary" onClick={() => runBenchmark(p.id)}>
          <Icon name="play" />
          Run benchmark
        </button>
      </div>
    </div>
  );
}

const PRECISIONS: Precision[] = ["BF16", "FP8"];

function ApplyForm({ p }: { p: Pool }) {
  const uid = useId();
  const [name, setName] = useState(p.name);
  const [region, setRegion] = useState<Region>(p.region);
  const [hardware, setHardware] = useState(p.hardware);
  const [modelId, setModelId] = useState(p.modelId);
  const [runtime, setRuntime] = useState(p.runtime);
  const [precision, setPrecision] = useState<Precision>(p.precision);
  const [throughput, setThroughput] = useState(String(p.throughput));
  const [slots, setSlots] = useState(String(p.slots));
  const [retention, setRetention] = useState(p.retention);
  const [contact, setContact] = useState(p.contact);
  const [signed, setSigned] = useState(false);
  const [tried, setTried] = useState(false);

  const tps = /^\d+$/.test(throughput.trim()) ? Number(throughput) : NaN;
  const sl = /^\d+$/.test(slots.trim()) ? Number(slots) : NaN;
  const model = getModel(modelId);
  const errs = {
    name: !name.trim() ? "Add a name." : name.trim().length > 40 ? "Up to 40 characters." : null,
    hardware: hardware.trim() ? null : "Add the hardware.",
    runtime: runtime.trim() ? null : "Add the runtime and version.",
    throughput: tps >= 100 && tps <= 100_000 ? null : "100 to 100,000.",
    slots: sl >= 1 && sl <= 64 ? null : "Whole number, 1 to 64.",
    contact: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.trim()) ? null : "Add a valid email.",
    signed: signed ? null : "Sign to prove control.",
  };
  const valid = Object.values(errs).every((e) => e === null);
  const err = (k: keyof typeof errs) => (tried ? errs[k] : null);
  const regionNote = model && !model.regions.includes(region) ? `No ${region} routes yet. You can still apply.` : null;

  return (
    <form
      className="ap-box ap-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!valid) return;
        submitApplication(p.id, {
          name: name.trim(),
          region,
          hardware: hardware.trim(),
          modelId,
          runtime: runtime.trim(),
          precision,
          throughput: tps,
          slots: sl,
          retention,
          contact: contact.trim(),
        });
      }}
    >
      <h3 className="ap-h3">Apply</h3>
      <div className="pd-grid">
        <div className="field">
          <label htmlFor={`${uid}-name`}>Pool name</label>
          <input id={`${uid}-name`} className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rack C" aria-invalid={!!err("name")} />
          {err("name") && <span className="field-error">{errs.name}</span>}
        </div>
        <div className="field">
          <span className="field-label" id={`${uid}-region`}>
            Region
          </span>
          <div className="seg" role="radiogroup" aria-labelledby={`${uid}-region`}>
            {REGIONS.map((r) => (
              <button key={r} type="button" role="radio" aria-checked={region === r} onClick={() => setRegion(r)}>
                {r}
              </button>
            ))}
          </div>
          {regionNote && <span className="help">{regionNote}</span>}
        </div>
        <div className="field">
          <label htmlFor={`${uid}-hw`}>Hardware</label>
          <input
            id={`${uid}-hw`}
            className="input"
            value={hardware}
            onChange={(e) => setHardware(e.target.value)}
            placeholder="4 × L40S 48GB"
            aria-invalid={!!err("hardware")}
          />
          {err("hardware") && <span className="field-error">{errs.hardware}</span>}
        </div>
        <div className="field">
          <label htmlFor={`${uid}-model`}>Model</label>
          <select id={`${uid}-model`} className="input pd-select" value={modelId} onChange={(e) => setModelId(e.target.value)}>
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}, {m.revision}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${uid}-rt`}>Runtime</label>
          <input id={`${uid}-rt`} className="input" value={runtime} onChange={(e) => setRuntime(e.target.value)} aria-invalid={!!err("runtime")} />
          {err("runtime") && <span className="field-error">{errs.runtime}</span>}
        </div>
        <div className="field">
          <span className="field-label" id={`${uid}-prec`}>
            Precision
          </span>
          <div className="seg" role="radiogroup" aria-labelledby={`${uid}-prec`}>
            {PRECISIONS.map((x) => (
              <button key={x} type="button" role="radio" aria-checked={precision === x} onClick={() => setPrecision(x)}>
                {x}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor={`${uid}-tps`}>Throughput</label>
          <div className="ap-input-unit">
            <input
              id={`${uid}-tps`}
              className="input"
              inputMode="numeric"
              value={throughput}
              onChange={(e) => setThroughput(e.target.value)}
              aria-invalid={!!err("throughput")}
            />
            <span className="unit">tokens/s</span>
          </div>
          {err("throughput") ? <span className="field-error">{errs.throughput}</span> : <span className="help">The benchmark checks this</span>}
        </div>
        <div className="field">
          <label htmlFor={`${uid}-slots`}>Slots</label>
          <input id={`${uid}-slots`} className="input" inputMode="numeric" value={slots} onChange={(e) => setSlots(e.target.value)} aria-invalid={!!err("slots")} />
          {err("slots") && <span className="field-error">{errs.slots}</span>}
        </div>
        <div className="field">
          <label htmlFor={`${uid}-ret`}>Retention</label>
          <select id={`${uid}-ret`} className="input pd-select" value={retention} onChange={(e) => setRetention(e.target.value)}>
            {RETENTION.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${uid}-mail`}>Ops contact</label>
          <input
            id={`${uid}-mail`}
            className="input"
            type="email"
            autoComplete="off"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="ops@example.com"
            aria-invalid={!!err("contact")}
          />
          {err("contact") && <span className="field-error">{errs.contact}</span>}
        </div>
        <div className="field is-wide">
          <span className="field-label">Payout wallet</span>
          <div className="ap-actions">
            <span className="ap-id">{short(PROVIDER_ADDRESS, 8, 6)}</span>
            {signed ? (
              <Word>Control proven</Word>
            ) : (
              <button type="button" className="lp-btn lp-btn-sm" onClick={() => setSigned(true)}>
                <Icon name="key" />
                Sign to prove control
              </button>
            )}
          </div>
          {err("signed") ? <span className="field-error">{errs.signed}</span> : <span className="help">Awards stay bound to it.</span>}
        </div>
      </div>
      <div className="ap-actions">
        <button type="submit" className="lp-btn lp-btn-primary">
          Send application
        </button>
        <button type="button" className="lp-btn" onClick={() => removePool(p.id)}>
          Discard
        </button>
      </div>
      {tried && !valid && <p className="field-error">Fix the marked fields.</p>}
    </form>
  );
}

function Waiting({ children }: { children: ReactNode }) {
  return (
    <div className="ap-loading" role="status">
      <span className="ap-spinner" aria-hidden="true" />
      {children}
    </div>
  );
}
