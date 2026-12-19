import { Reveal } from "./Reveal";

// Everything here is in the whitepaper v1.0. Icons are drawn for this page,
// one stroke colour, so they read as part of the diagrams around them.
const ITEMS = [
  {
    t: "OpenAI Batch format",
    d: "Text requests in JSONL, one per line. A file built for OpenAI's Batch API needs no changes.",
    icon: "M5 3h7l4 4v10H5z M12 3v4h4 M8 10h5 M8 13h5",
  },
  {
    t: "Agents over MCP",
    d: "An agent can post and fund jobs on its own, inside a spending limit you set.",
    icon: "M10 3v3 M5 8h10v8H5z M8 12h.01 M12 12h.01 M3 11v3 M17 11v3",
  },
  {
    t: "HTTP API",
    d: "Scripts use the same flow under /v1: upload, fund, check status, fetch results.",
    icon: "M7 6l-4 4 4 4 M13 6l4 4-4 4 M11 4l-2 12",
  },
  {
    t: "Signed webhooks",
    d: "Get a call when a job settles. Each one is signed with HMAC-SHA256.",
    icon: "M4 10a6 6 0 0 1 12 0 M7 10a3 3 0 0 1 6 0 M10 10v7",
  },
];

const POLICY = [
  { k: "Models", v: "Llama 3.1 8B, Llama 3.3 70B" },
  { k: "Per job", v: "up to 5 USDG" },
  { k: "In total", v: "up to 50 USDG" },
  { k: "Jobs at once", v: "3" },
  { k: "Expires", v: "in 30 days" },
];

/** The agent permission, as the app shows it. Values are an example. */
export function AgentCard() {
  return (
    <Reveal className="ag" threshold={0.35}>
      <div className="ag-head">
        <div>
          <p className="ag-title">Agent permission</p>
          <p className="ag-sub mono">support-bot · over MCP</p>
        </div>
        <span className="ag-on">Active</span>
      </div>
      <dl className="ag-rows">
        {POLICY.map((p, i) => (
          <div key={p.k} style={{ transitionDelay: `${[0, 60, 110, 150, 180][i]}ms` }}>
            <dt>{p.k}</dt>
            <dd>{p.v}</dd>
          </div>
        ))}
      </dl>
      <div className="ag-job">
        <div className="ag-job-line">
          <span className="mono">support-tickets.jsonl</span>
          <span className="num">1.16 of 5 USDG</span>
        </div>
        <div className="ag-meter" aria-hidden="true">
          <span className="ag-meter-fill" />
        </div>
        <p className="ag-note">Last job, inside the per-job limit. Example values.</p>
      </div>
    </Reveal>
  );
}

export function BuiltForGrid() {
  return (
    <Reveal as="div" className="bfor" threshold={0.2}>
      <ul className="bfor-grid">
        {ITEMS.map((it, i) => (
          <li key={it.t} style={{ transitionDelay: `${Math.round(Math.sqrt(i) * 70)}ms` }}>
            <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" className="bfor-icon">
              <path d={it.icon} />
            </svg>
            <h3 className="bfor-t">{it.t}</h3>
            <p className="bfor-d">{it.d}</p>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}
