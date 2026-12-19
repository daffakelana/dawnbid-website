"use client";

import Link from "next/link";
import { Fragment, useEffect, useId, useState, type ReactNode } from "react";
import { Dialog, Empty, Icon, Kv, Loading, Meta, PageHead, Section, useNow, type IconName } from "@/components/app/ui";
import {
  createHook,
  createKey,
  deleteHook,
  dismissDevError,
  EVENTS,
  ok,
  REPLAY_MS,
  replayDelivery,
  RETRY_LABELS,
  revokeKey,
  rotateHookSecret,
  rotateKey,
  SCOPES,
  setHookEnabled,
  testHook,
  useDev,
  validHookUrl,
  type ApiKey,
  type Env,
  type Hook,
} from "@/lib/developer";
import { ago, span, utcDay } from "@/lib/provider";
import { Secret } from "./Secret";

const JUMP = [
  { id: "dv-keys", label: "API keys" },
  { id: "dv-start", label: "Quick start" },
  { id: "dv-endpoints", label: "Endpoints" },
  { id: "dv-agents", label: "Agents" },
  { id: "dv-hooks", label: "Webhooks" },
  { id: "dv-errors", label: "Errors" },
];

/** One short line led by an icon. */
function Note({ children, icon = "info", status = false }: { children: ReactNode; icon?: IconName; status?: boolean }) {
  return (
    <p className="ap-note dv-note" role={status ? "status" : undefined}>
      <Icon name={icon} />
      <span>{children}</span>
    </p>
  );
}

export function DevelopersPage() {
  const s = useDev();
  const now = useNow(1000);
  const [creating, setCreating] = useState(false);
  const ready = s.hydrated && now > 0;
  return (
    <>
      <PageHead
        title="Developers"
        context="Example data."
        actions={
          ready ? (
            <button type="button" className="lp-btn lp-btn-primary" onClick={() => setCreating(true)}>
              <Icon name="key" />
              Create API key
            </button>
          ) : undefined
        }
      />
      <nav className="ap-tabs" aria-label="On this page">
        {JUMP.map((j) => (
          <a key={j.id} href={`#${j.id}`}>
            {j.label}
          </a>
        ))}
      </nav>
      {!ready ? (
        <Loading what="developer settings" />
      ) : (
        <>
          {s.loadError && (
            <div className="ap-alert is-bad" role="alert" style={{ marginBottom: 24 }}>
              <div style={{ flex: 1 }}>
                <strong>Saved settings could not be read.</strong> Example data loaded instead.
              </div>
              <button type="button" className="lp-btn lp-btn-sm" onClick={dismissDevError}>
                Dismiss
              </button>
            </div>
          )}
          <Keys keys={s.keys} now={now} onCreate={() => setCreating(true)} />
          <QuickStart />
          <Endpoints />
          <Agents />
          <Webhooks hooks={s.hooks} now={now} />
          <Errors />
        </>
      )}
      <Dialog open={creating} onClose={() => setCreating(false)} title="Create an API key">
        <CreateKey onDone={() => setCreating(false)} />
      </Dialog>
    </>
  );
}

// ---------- API keys ----------

function Keys({ keys, now, onCreate }: { keys: ApiKey[]; now: number; onCreate: () => void }) {
  const [env, setEnv] = useState<Env>("test");
  const [confirm, setConfirm] = useState<{ id: string; kind: "rotate" | "revoke" } | null>(null);
  const list = keys.filter((k) => k.env === env);
  const target = confirm ? keys.find((k) => k.id === confirm.id) : undefined;
  return (
    <Section
      id="dv-keys"
      title="API keys"
      className="dv-sec"
      aside={
        <div className="seg" role="radiogroup" aria-label="Environment">
          {(["test", "live"] as const).map((e) => (
            <button key={e} type="button" role="radio" aria-checked={env === e} onClick={() => setEnv(e)}>
              {e === "test" ? "Test" : "Production"} {keys.filter((k) => k.env === e && !k.revokedAt).length}
            </button>
          ))}
        </div>
      }
    >
      {list.length === 0 ? (
        <Empty
          title={`No ${env === "test" ? "test" : "production"} keys`}
          action={
            <button type="button" className="lp-btn lp-btn-primary" onClick={onCreate}>
              Create API key
            </button>
          }
        >
          One key per service, with only the scopes it needs.
        </Empty>
      ) : (
        <div className="ap-table-wrap">
          <table className="ap-table is-stack">
            <thead>
              <tr>
                <th>Name</th>
                <th>Key</th>
                <th>Scopes</th>
                <th>Last used</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {list.map((k) => (
                <tr key={k.id}>
                  <td className="ap-td-main">
                    <div className="ap-cell-main">
                      <span>{k.name}</span>
                      <span>
                        {k.revokedAt ? `Revoked ${utcDay(k.revokedAt)}` : k.rotatedAt ? `Rotated ${ago(k.rotatedAt, now)}` : `Created ${utcDay(k.createdAt)}`}
                      </span>
                    </div>
                  </td>
                  <td data-k="Key">{k.revokedAt ? <span className="dv-state is-quiet">Revoked</span> : <Secret value={k.secret} label={`${k.name} key`} />}</td>
                  <td data-k="Scopes">
                    <span className="dv-scopes">
                      {k.scopes.map((sc) => (
                        <span key={sc} className="dv-scope">
                          {sc}
                        </span>
                      ))}
                    </span>
                  </td>
                  <td data-k="Last used">
                    <Meta icon="clock" label="Last used">
                      {k.lastUsedAt ? ago(k.lastUsedAt, now) : "Never"}
                    </Meta>
                  </td>
                  <td className="ap-td-act r">
                    {!k.revokedAt && (
                      <div className="ap-actions is-end dv-nowrap">
                        <button type="button" className="lp-btn lp-btn-sm" onClick={() => setConfirm({ id: k.id, kind: "rotate" })}>
                          <Icon name="retry" />
                          Rotate
                        </button>
                        <button type="button" className="lp-btn lp-btn-sm lp-btn-danger" onClick={() => setConfirm({ id: k.id, kind: "revoke" })}>
                          Revoke
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Dialog open={!!target} onClose={() => setConfirm(null)} title={confirm?.kind === "rotate" ? `Rotate ${target?.name ?? "key"}?` : `Revoke ${target?.name ?? "key"}?`}>
        <div className="ap-stack">
          <p className="ap-p">
            {confirm?.kind === "rotate" ? "The old secret stops working now." : "It stops working now and cannot come back. Funded jobs keep running."}
          </p>
          <div className="ap-actions is-end">
            <button type="button" className="lp-btn" onClick={() => setConfirm(null)}>
              Cancel
            </button>
            <button
              type="button"
              className={`lp-btn ${confirm?.kind === "revoke" ? "lp-btn-danger" : "lp-btn-primary"}`}
              onClick={() => {
                if (!confirm) return;
                if (confirm.kind === "rotate") rotateKey(confirm.id);
                else revokeKey(confirm.id);
                setConfirm(null);
              }}
            >
              {confirm?.kind === "rotate" ? "Rotate key" : "Revoke key"}
            </button>
          </div>
        </div>
      </Dialog>
    </Section>
  );
}

function CreateKey({ onDone }: { onDone: () => void }) {
  const uid = useId();
  const [name, setName] = useState("");
  const [env, setEnv] = useState<Env>("test");
  const [scopes, setScopes] = useState<string[]>(["market.read", "batches.read"]);
  const [tried, setTried] = useState(false);
  const [made, setMade] = useState<ApiKey | null>(null);
  const nameErr = !name.trim() ? "Add a name." : name.trim().length > 40 ? "Up to 40 characters." : null;
  const scopeErr = scopes.length ? null : "Pick at least one.";

  if (made) {
    return (
      <div className="ap-stack">
        <div className="ap-alert is-good" role="status">
          <div>
            <strong>{made.name} is ready.</strong> Store the secret now.
          </div>
        </div>
        <Kv
          rows={[
            { k: "Environment", v: made.env === "test" ? "Test" : "Production" },
            { k: "Secret", v: <Secret value={made.secret} label="new key" /> },
          ]}
        />
        <div className="ap-actions is-end">
          <button type="button" className="lp-btn" onClick={onDone}>
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="ap-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (nameErr || scopeErr) return;
        setMade(createKey(name.trim(), env, scopes));
      }}
    >
      <div className="field">
        <label htmlFor={`${uid}-name`}>Name</label>
        <input id={`${uid}-name`} className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nightly pipeline" aria-invalid={tried && !!nameErr} />
        {tried && nameErr && <span className="field-error">{nameErr}</span>}
      </div>
      <div className="field">
        <span className="field-label" id={`${uid}-env`}>
          Environment
        </span>
        <div className="seg" role="radiogroup" aria-labelledby={`${uid}-env`}>
          {(["test", "live"] as const).map((e) => (
            <button key={e} type="button" role="radio" aria-checked={env === e} onClick={() => setEnv(e)}>
              {e === "test" ? "Test" : "Production"}
            </button>
          ))}
        </div>
        <span className="help">{env === "test" ? "Test funds only." : "Real funds, once a wallet signs."}</span>
      </div>
      <fieldset className="ap-fieldset">
        <legend>Scopes</legend>
        <div>
          {SCOPES.map((sc) => (
            <label key={sc.id} className="ap-check">
              <input
                type="checkbox"
                checked={scopes.includes(sc.id)}
                onChange={(e) => setScopes(e.target.checked ? [...scopes, sc.id] : scopes.filter((x) => x !== sc.id))}
              />
              <span>
                <span className="dv-scope">{sc.id}</span> {sc.label}
              </span>
            </label>
          ))}
        </div>
        {tried && scopeErr ? (
          <span className="field-error">{scopeErr}</span>
        ) : (
          <span className="help">Proposed names. The whitepaper defines only files.write.</span>
        )}
      </fieldset>
      <div className="ap-actions is-end">
        <button type="button" className="lp-btn" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="lp-btn lp-btn-primary">
          Create key
        </button>
      </div>
    </form>
  );
}

// ---------- code panels ----------

function CodePanel({ tabs, label }: { tabs: { id: string; label: string; code: string }[]; label: string }) {
  const [on, setOn] = useState(tabs[0].id);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1400);
    return () => clearTimeout(t);
  }, [copied]);
  const cur = tabs.find((t) => t.id === on) ?? tabs[0];
  return (
    <div className="ap-ink">
      <div className="ap-ink-head dv-ink-head-wrap">
        {tabs.length > 1 ? (
          <div className="dv-ink-tabs" role="tablist" aria-label={label}>
            {tabs.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={t.id === on} onClick={() => setOn(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        ) : (
          <span>{tabs[0].label}</span>
        )}
        <button
          type="button"
          className="dv-ink-copy"
          aria-label={copied ? "Copied" : `Copy ${cur.label}`}
          title={`Copy ${cur.label}`}
          onClick={() => navigator.clipboard?.writeText(cur.code).then(() => setCopied(true), () => setCopied(false))}
        >
          <Icon name={copied ? "check" : "copy"} />
        </button>
      </div>
      <div className="ap-ink-body dv-ink-body" role={tabs.length > 1 ? "tabpanel" : undefined}>
        <pre>{cur.code}</pre>
      </div>
    </div>
  );
}

const QUOTE = `curl -X POST "$DAWNBID_API_URL/v1/quotes" \\
  -H "Authorization: Bearer $DAWNBID_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"file_id":"file_news","model":"demo-text-r1","mode":"auction",
       "budget_micro":"2000000","window_hours":6,"allow_replacement":true,
       "region_policy":"approved_global"}'

# 201
{"quote_id":"q_71","initial_hold_micro":"2000000","fee_bps":500,
 "auction_seconds":120,"window_hours":6,"requires_signature":true}`;

const BOOK = `curl -X POST "$DAWNBID_API_URL/v1/batches" \\
  -H "Authorization: Bearer $DAWNBID_KEY" \\
  -H "Idempotency-Key: book-news-2026-12-19" \\
  -H "Content-Type: application/json" \\
  -d '{"quote_id":"q_71","buyer":"0x…","authorization":"0x…","nonce":"…"}'

# 201 created, 200 same retry, 409 same key with new params
{"batch_id":"job_71","quote_id":"q_71","escrow_state":"funding_pending",
 "execution_state":"waiting_for_funds","accepted_rows":0}`;

const INVOICE = `curl "$DAWNBID_API_URL/v1/batches/job_71/invoice" \\
  -H "Authorization: Bearer $DAWNBID_KEY"

# 200
{"batch_id":"job_71","escrow_state":"settled","outcome":"complete",
 "accepted_rows":10000,"failed_rows":0,"initial_hold_micro":"2000000",
 "awarded_cap_micro":"1575000","released_at_award_micro":"425000",
 "provider_credits":[{"provider":"B","amount_micro":"1100000"}],
 "fee_micro":"55000","charge_micro":"1155000",
 "released_at_close_micro":"420000","returned_micro":"845000"}`;

function QuickStart() {
  return (
    <Section id="dv-start" title="Quick start" className="dv-sec" aside="OpenAPI 3.1">
      <div className="ap-cols">
        <CodePanel
          label="Example requests"
          tabs={[
            { id: "quote", label: "Quote", code: QUOTE },
            { id: "book", label: "Book", code: BOOK },
            { id: "invoice", label: "Invoice", code: INVOICE },
          ]}
        />
        <div className="ap-stack">
          <Kv
            rows={[
              { k: "Base path", v: <span className="dv-path">/v1</span> },
              { k: "Auth", v: "Bearer key" },
              { k: "Money", v: <span className="dv-path">*_micro = micro-USDG</span> },
              { k: "Retries", v: "Same Idempotency-Key" },
            ]}
          />
          <Note>
            <span className="ap-id">DAWNBID_API_URL</span> is your account&apos;s base address.
          </Note>
        </div>
      </div>
    </Section>
  );
}

// ---------- endpoints ----------

type Group = "Buyers" | "Suppliers" | "Runner" | "Account";

const ENDPOINTS: { m: string; p: string; g: Group; what: string }[] = [
  { m: "GET", p: "/models", g: "Buyers", what: "Models, rates, regions. Public." },
  { m: "POST", p: "/files", g: "Buyers", what: "Upload JSONL." },
  { m: "GET", p: "/files/{id}", g: "Buyers", what: "File state, line errors." },
  { m: "POST", p: "/quotes", g: "Buyers", what: "Windows, max hold, expiry." },
  { m: "POST", p: "/batches", g: "Buyers", what: "Book a signed quote." },
  { m: "GET", p: "/batches", g: "Buyers", what: "Job history." },
  { m: "GET", p: "/batches/{id}", g: "Buyers", what: "One job." },
  { m: "GET", p: "/batches/{id}/artifacts", g: "Buyers", what: "Short-lived file links." },
  { m: "GET", p: "/batches/{id}/invoice", g: "Buyers", what: "Itemized invoice." },
  { m: "POST", p: "/batches/{id}/cancel", g: "Buyers", what: "Stop a job." },
  { m: "POST", p: "/batches/{id}/challenges", g: "Buyers", what: "Open a challenge." },
  { m: "POST", p: "/suppliers/pools", g: "Suppliers", what: "Enroll a pool." },
  { m: "PUT", p: "/pools/{id}/offer", g: "Suppliers", what: "Set a standing offer." },
  { m: "PUT", p: "/auctions/{id}/bid", g: "Suppliers", what: "Place a sealed bid." },
  { m: "GET", p: "/auctions", g: "Suppliers", what: "Open auctions, your bids." },
  { m: "GET", p: "/auctions/{id}", g: "Suppliers", what: "One auction." },
  { m: "POST", p: "/runner/heartbeat", g: "Runner", what: "Report health." },
  { m: "POST", p: "/runner/leases", g: "Runner", what: "Claim work." },
  { m: "POST", p: "/leases/{id}/renew", g: "Runner", what: "Renew a lease." },
  { m: "POST", p: "/leases/{id}/results", g: "Runner", what: "Checkpoint signed results." },
  { m: "GET", p: "/wallet", g: "Account", what: "Balances and holds." },
  { m: "GET", p: "/suppliers/earnings", g: "Account", what: "Claimable credits." },
];

const GROUPS: ("All" | Group)[] = ["All", "Buyers", "Suppliers", "Runner", "Account"];

function Endpoints() {
  const [g, setG] = useState<"All" | Group>("All");
  const list = ENDPOINTS.filter((e) => g === "All" || e.g === g);
  return (
    <Section
      id="dv-endpoints"
      title="Endpoints"
      className="dv-sec"
      aside={
        <div className="seg dv-seg-scroll" role="radiogroup" aria-label="Filter endpoints">
          {GROUPS.map((x) => (
            <button key={x} type="button" role="radio" aria-checked={g === x} onClick={() => setG(x)}>
              {x}
            </button>
          ))}
        </div>
      }
    >
      <div className="ap-table-wrap">
        <table className="ap-table is-stack">
          <thead>
            <tr>
              <th>Endpoint</th>
              <th>For</th>
              <th>Does</th>
            </tr>
          </thead>
          <tbody>
            {list.map((e) => (
              <tr key={`${e.m} ${e.p}`}>
                <td className="ap-td-main">
                  <span className="dv-method">{e.m}</span> <span className="dv-path">/v1{e.p}</span>
                </td>
                <td data-k="For">{e.g}</td>
                <td data-k="Does" className="dv-muted">
                  {e.what}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

// ---------- agents ----------

const MCP_CONFIG = `{
  "mcpServers": {
    "dawnbid": {
      "transport": "streamable-http",
      "url": "\${DAWNBID_MCP_URL}"
    }
  }
}`;

const TOOLS: { tool: string; group: string; needs: string }[] = [
  { tool: "list_models", group: "Market read", needs: "Price and timing" },
  { tool: "compare_quotes", group: "Market read", needs: "Price and timing" },
  { tool: "upload_batch", group: "Submit", needs: "files.write" },
  { tool: "create_batch", group: "Submit", needs: "Exact quote, idempotency key, fresh signature" },
  { tool: "get_status", group: "Job read", needs: "Owner only" },
  { tool: "get_invoice", group: "Job read", needs: "Owner only" },
  { tool: "get_results", group: "Job read", needs: "Results permission" },
  { tool: "stop_batch", group: "Stop", needs: "Jobs in the grant" },
];

function Agents() {
  return (
    <Section id="dv-agents" title="Agents (MCP)" className="dv-sec">
      <div className="ap-cols">
        <div className="ap-stack">
          <div className="ap-table-wrap">
            <table className="ap-table is-stack">
              <thead>
                <tr>
                  <th>Tool</th>
                  <th>Permission</th>
                  <th>Needs</th>
                </tr>
              </thead>
              <tbody>
                {TOOLS.map((t) => (
                  <tr key={t.tool}>
                    <td className="ap-td-main">
                      <span className="dv-path">{t.tool}</span>
                    </td>
                    <td data-k="Permission" className="dv-nowrap">
                      {t.group}
                    </td>
                    <td data-k="Needs" className="dv-muted">
                      {t.needs}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="ap-stack">
          <CodePanel label="MCP client config" tabs={[{ id: "cfg", label: "Client config", code: MCP_CONFIG }]} />
          <Kv
            rows={[
              { k: <Meta icon="plug">Transport</Meta>, v: "Streamable HTTP" },
              { k: <Meta icon="key">Sign-in</Meta>, v: "OAuth, PKCE S256" },
              { k: <Meta icon="clock">Tokens</Meta>, v: "Short-lived" },
              { k: <Meta icon="wallet">Paying</Meta>, v: "Wallet signature" },
            ]}
          />
          <Link className="ap-link dv-link" href="/app/wallet">
            Set agent limits in Wallet
            <Icon name="arrowUpRight" />
          </Link>
        </div>
      </div>
    </Section>
  );
}

// ---------- webhooks ----------

const VERIFY = `import crypto from "node:crypto";

// rawBody: the exact bytes received, before any JSON parsing
export function verify(rawBody, headers, secret) {
  const ts = Number(headers["dawnbid-timestamp"]);
  const sig = headers["dawnbid-signature"] ?? "";
  if (Math.abs(Date.now() / 1000 - ts) > 300) return false;
  const want = crypto
    .createHmac("sha256", secret)
    .update(\`\${ts}.\${rawBody}\`)
    .digest("hex");
  return sig.length === want.length &&
    crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want));
}`;

function Webhooks({ hooks, now }: { hooks: Hook[]; now: number }) {
  const [open, setOpen] = useState<string | null>(hooks[0]?.id ?? null);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // A result line, not a standing note: it clears itself.
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 5000);
    return () => clearTimeout(t);
  }, [note]);
  const rm = removing ? hooks.find((h) => h.id === removing) : undefined;
  return (
    <Section
      id="dv-hooks"
      title="Webhooks"
      className="dv-sec"
      aside={
        <button type="button" className="lp-btn lp-btn-sm" onClick={() => setCreating(true)}>
          <Icon name="plus" />
          Add endpoint
        </button>
      }
    >
      {note && (
        <Note icon="checkCircle" status>
          {note}
        </Note>
      )}
      {hooks.length === 0 ? (
        <Empty
          title="No endpoints"
          action={
            <button type="button" className="lp-btn lp-btn-primary" onClick={() => setCreating(true)}>
              Add endpoint
            </button>
          }
        >
          Hear about awards and settlements without polling.
        </Empty>
      ) : (
        <div className="ap-table-wrap">
          <table className="ap-table is-stack">
            <thead>
              <tr>
                <th>Endpoint</th>
                <th>Status</th>
                <th>Last response</th>
                <th>Next retry</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {hooks.map((h) => {
                const last = h.deliveries[0];
                const retry = h.deliveries.find((d) => d.nextRetryAt && d.nextRetryAt > now);
                const isOpen = open === h.id;
                return (
                  <Fragment key={h.id}>
                    <tr>
                      <td className="ap-td-main">
                        <div className="ap-cell-main">
                          <span className="dv-hook-url">{h.url}</span>
                          <span>
                            <Meta icon="pulse" label="Events">
                              {h.events.length} of {EVENTS.length}
                            </Meta>
                          </span>
                        </div>
                      </td>
                      <td data-k="Status">
                        <span className={`dv-state${h.enabled ? "" : " is-quiet"}`}>{h.enabled ? "Active" : "Disabled"}</span>
                      </td>
                      <td data-k="Last response">
                        {last ? (
                          <>
                            <span className={`dv-state${ok(last.code) ? "" : " is-bad"}`}>{last.code ?? "Timed out"}</span>
                            <span className="dv-sub">{ago(last.at, now)}</span>
                          </>
                        ) : (
                          <span className="dv-sub">None yet</span>
                        )}
                      </td>
                      <td data-k="Next retry">
                        {retry?.nextRetryAt ? (
                          <>
                            <Meta icon="retry" label="Next retry">
                              in {span(retry.nextRetryAt - now)}
                            </Meta>
                            <span className="dv-sub">Try {retry.attempt + 1}</span>
                          </>
                        ) : (
                          <span className="dv-sub">None</span>
                        )}
                      </td>
                      <td className="ap-td-act r">
                        <div className="ap-actions is-end">
                          <button
                            type="button"
                            className="lp-btn lp-btn-sm"
                            aria-expanded={isOpen}
                            aria-controls={`hook-${h.id}`}
                            onClick={() => setOpen(isOpen ? null : h.id)}
                          >
                            {isOpen ? "Hide" : "Details"}
                            <Icon name="chevronDown" className={`dv-chev${isOpen ? " is-flip" : ""}`} />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="dv-row-detail">
                        <td colSpan={5} id={`hook-${h.id}`}>
                          <HookDetail h={h} now={now} onNote={setNote} onRemove={() => setRemoving(h.id)} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="ap-two" style={{ marginTop: 40 }}>
        <div className="ap-stack">
          <h3 className="ap-h3">Verify each delivery</h3>
          <Kv
            rows={[
              { k: "DawnBid-Timestamp", v: "Unix seconds" },
              { k: "DawnBid-Signature", v: "Hex HMAC-SHA256" },
              { k: "Signed", v: <span className="dv-path">timestamp.raw_body</span> },
              { k: "Tolerance", v: "5 min" },
            ]}
          />
          <h3 className="ap-h3 dv-h3-icon">
            <Icon name="retry" />
            Retries
          </h3>
          <ol className="dv-retry" aria-label="Retry schedule">
            {RETRY_LABELS.map((r) => (
              <li key={r}>{r}</li>
            ))}
            <li className="is-replay">Replay for 7 days</li>
          </ol>
        </div>
        <CodePanel label="Verify a delivery" tabs={[{ id: "node", label: "Node.js", code: VERIFY }]} />
      </div>

      <Dialog open={creating} onClose={() => setCreating(false)} title="Add a webhook endpoint" wide>
        <CreateHook
          onDone={(h) => {
            setCreating(false);
            if (h) {
              setOpen(h.id);
              setNote("Endpoint added.");
            }
          }}
        />
      </Dialog>
      <Dialog open={!!rm} onClose={() => setRemoving(null)} title="Delete this endpoint?">
        <div className="ap-stack">
          <p className="ap-p">
            <span className="dv-hook-url">{rm?.url}</span> stops getting events and its history is removed. Disable it to pause instead.
          </p>
          <div className="ap-actions is-end">
            <button type="button" className="lp-btn" onClick={() => setRemoving(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="lp-btn lp-btn-danger"
              onClick={() => {
                if (rm) deleteHook(rm.id);
                setRemoving(null);
              }}
            >
              Delete endpoint
            </button>
          </div>
        </div>
      </Dialog>
    </Section>
  );
}

function HookDetail({ h, now, onNote, onRemove }: { h: Hook; now: number; onNote: (s: string) => void; onRemove: () => void }) {
  return (
    <div className="dv-detail">
      <div className="ap-two">
        <Kv
          rows={[
            { k: <Meta icon="key">Secret</Meta>, v: <Secret value={h.secret} label="signing secret" /> },
            { k: <Meta icon="calendar">Created</Meta>, v: utcDay(h.createdAt) },
          ]}
        />
        <div className="ap-stack-sm">
          <Meta icon="pulse">Events</Meta>
          <span className="dv-scopes">
            {h.events.map((e) => (
              <span key={e} className="dv-scope">
                {e}
              </span>
            ))}
          </span>
        </div>
      </div>
      <div className="ap-actions">
        <button
          type="button"
          className="lp-btn lp-btn-sm"
          disabled={!h.enabled}
          onClick={() => {
            testHook(h.id);
            onNote("Test event sent. Answered 200.");
          }}
        >
          <Icon name="play" />
          Send test
        </button>
        <button
          type="button"
          className="lp-btn lp-btn-sm"
          onClick={() => {
            rotateHookSecret(h.id);
            onNote("New signing secret issued.");
          }}
        >
          <Icon name="retry" />
          Rotate secret
        </button>
        <button type="button" className="lp-btn lp-btn-sm" onClick={() => setHookEnabled(h.id, !h.enabled)}>
          <Icon name={h.enabled ? "pause" : "play"} />
          {h.enabled ? "Disable" : "Enable"}
        </button>
        <button type="button" className="lp-btn lp-btn-sm lp-btn-danger" onClick={onRemove}>
          Delete
        </button>
      </div>
      {h.deliveries.length === 0 ? (
        <Note>No deliveries yet.</Note>
      ) : (
        <table className="ap-table is-stack dv-deliveries">
          <thead>
            <tr>
              <th>Event</th>
              <th>Try</th>
              <th>Response</th>
              <th>When</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {h.deliveries.slice(0, 8).map((d) => {
              const canReplay = now - d.at <= REPLAY_MS;
              return (
                <tr key={d.id}>
                  <td className="ap-td-main">
                    <div className="ap-cell-main">
                      <span className="dv-path">{d.event}</span>
                      <span>
                        <span className="ap-id">{d.eventId}</span>
                        {d.jobId ? `, ${d.jobId}` : ""}
                      </span>
                    </div>
                  </td>
                  <td data-k="Try">{d.attempt}</td>
                  <td data-k="Response">
                    <span className={`dv-state${ok(d.code) ? "" : " is-bad"}`}>{d.code ?? "Timed out"}</span>
                  </td>
                  <td data-k="When">{ago(d.at, now)}</td>
                  <td className="ap-td-act r">
                    {canReplay ? (
                      <button
                        type="button"
                        className="lp-btn lp-btn-sm"
                        onClick={() => {
                          const r = replayDelivery(h.id, d.id);
                          onNote(r.ok ? `Replayed ${d.eventId}. Answered 200.` : r.text);
                        }}
                      >
                        <Icon name="retry" />
                        Replay
                      </button>
                    ) : (
                      <span className="dv-sub">Closed</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

function CreateHook({ onDone }: { onDone: (h: Hook | null) => void }) {
  const uid = useId();
  const [url, setUrl] = useState("https://");
  const [events, setEvents] = useState<string[]>(["auction.awarded", "auction.unmatched", "batch.at_risk", "batch.delivered", "batch.settled", "batch.refunded"]);
  const [tried, setTried] = useState(false);
  const urlErr = validHookUrl(url);
  const evErr = events.length ? null : "Pick at least one.";
  const all = events.length === EVENTS.length;
  return (
    <form
      className="ap-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (urlErr || evErr) return;
        onDone(createHook(url, events));
      }}
    >
      <div className="field">
        <label htmlFor={`${uid}-url`}>Endpoint URL</label>
        <input
          id={`${uid}-url`}
          className="input"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          aria-invalid={tried && !!urlErr}
          placeholder="https://example.com/hooks/dawnbid"
        />
        {tried && urlErr ? <span className="field-error">{urlErr}</span> : <span className="help">HTTPS only.</span>}
      </div>
      <fieldset className="ap-fieldset">
        <legend>Events</legend>
        <div className="ap-actions">
          <button type="button" className="ap-link" onClick={() => setEvents(all ? [] : [...EVENTS])} style={{ minHeight: 32 }}>
            {all ? "Clear all" : "Select all"}
          </button>
        </div>
        <div className="dv-events">
          {EVENTS.map((ev) => (
            <label key={ev} className="ap-check">
              <input
                type="checkbox"
                checked={events.includes(ev)}
                onChange={(e) => setEvents(e.target.checked ? [...events, ev] : events.filter((x) => x !== ev))}
              />
              <span>{ev}</span>
            </label>
          ))}
        </div>
        {tried && evErr && <span className="field-error">{evErr}</span>}
      </fieldset>
      <div className="ap-actions is-end">
        <button type="button" className="lp-btn" onClick={() => onDone(null)}>
          Cancel
        </button>
        <button type="submit" className="lp-btn lp-btn-primary">
          Add endpoint
        </button>
      </div>
    </form>
  );
}

// ---------- errors ----------

const ERRORS: { code: string; what: string }[] = [
  { code: "400, 422", what: "Fix the field or line." },
  { code: "401, 403", what: "Refresh the key or add the scope." },
  { code: "409", what: "Read the code. Recover the first booking." },
  { code: "429", what: "Wait for Retry-After. Keep the same key." },
  { code: "5xx, timeout", what: "Poll the job, or retry with the same key." },
];

function Errors() {
  return (
    <Section id="dv-errors" title="Errors" className="dv-sec">
      <div className="ap-table-wrap">
        <table className="ap-table is-stack">
          <thead>
            <tr>
              <th>Status</th>
              <th>Do this</th>
            </tr>
          </thead>
          <tbody>
            {ERRORS.map((e) => (
              <tr key={e.code}>
                <td className="ap-td-main dv-nowrap">
                  <span className="dv-path">{e.code}</span>
                </td>
                <td data-k="Do this" className="dv-muted">
                  {e.what}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
