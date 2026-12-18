import "./landing.css";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Lockup } from "@/components/Logo";
import { HeroLive } from "@/components/HeroLive";
import { ModelMarket } from "@/components/ModelMarket";
import { EscrowIso } from "@/components/EscrowIso";
import { AuctionDemo } from "@/components/AuctionDemo";
import { EscrowCalculator } from "@/components/EscrowCalculator";
import { CodeTabs } from "@/components/CodeTabs";
import { ClockIcon, ShieldIcon } from "@/components/Icons";
import { DotMatrix } from "@/components/DotMatrix";
import { WindowCompare } from "@/components/WindowCompare";
import { Waitlist } from "@/components/Waitlist";
import { GetStarted } from "@/components/GetStarted";
import { SOCIALS } from "@/components/Socials";

const JSONL = `{"custom_id":"ticket-0001","method":"POST","url":"/v1/chat/completions","body":{"model":"llama-3.1-8b","messages":[{"role":"user","content":"Summarize this support ticket in one line: ..."}],"max_tokens":120}}
{"custom_id":"ticket-0002","method":"POST","url":"/v1/chat/completions","body":{"model":"llama-3.1-8b","messages":[{"role":"user","content":"Summarize this support ticket in one line: ..."}],"max_tokens":120}}`;

const WEBHOOK = `import { createHmac, timingSafeEqual } from "node:crypto";

// DawnBid signs every webhook with HMAC-SHA256.
export function isFromDawnBid(rawBody, headers, secret) {
  const timestamp = headers["dawnbid-timestamp"];
  const signature = headers["dawnbid-signature"];
  if (!timestamp || !signature) return false;

  const expected = createHmac("sha256", secret)
    .update(\`\${timestamp}.\${rawBody}\`)
    .digest("hex");

  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}`;

const PROVIDER_STEPS = [
  {
    title: "Apply",
    text: "Prove control of your payout wallet and list your region, hardware, model revisions, throughput and retention policy.",
  },
  {
    title: "Install the runner",
    text: "It connects out over TLS. A one-time enrollment token becomes a machine credential you can revoke.",
  },
  {
    title: "Bid privately",
    text: "Offer a max bill and a finish time. You never see other bids or the buyer's prompts before you win.",
  },
  {
    title: "Run, then withdraw",
    text: "Work in leased chunks of up to 64 rows. After settlement you pull your payout from escrow.",
  },
];

const TRUST = [
  {
    k: "Bids",
    v: "Private",
    t: "Bidders do not see each other's prices or your prompts.",
  },
  {
    k: "Prompts",
    v: "Read by the winner",
    t: "The provider running your rows can read them. The pilot accepts public or non-sensitive text only.",
  },
  {
    k: "Storage",
    v: "Encrypted",
    t: "In transit and at rest. Download links expire after 5 minutes, content stays out of logs.",
  },
  {
    k: "Disputes",
    v: "2 of 3 reviewers",
    t: "Evidence digests go on-chain, the files stay private. A correction never exceeds your locked ceiling.",
  },
  {
    k: "Pilot limits",
    v: "25 USDG a job",
    t: "And 1,000 USDG in open holds across the pilot, while the system is proven.",
  },
  {
    k: "Track record",
    v: "Public, 30 days",
    t: "Per provider: tasks, accepted rows, late jobs, replacements. Under 10 tasks is marked as limited history.",
  },
];

const FAQ = [
  {
    q: "Can the provider see my prompts?",
    a: "The provider that wins, or a replacement, can read the rows it processes. Bidders cannot. That is why the pilot only accepts public or non-sensitive text, and the app tells you before you upload and before you book.",
  },
  {
    q: "What happens if my batch is late?",
    a: "Every bid promises a finish time inside your window. If no usage is proposed by one hour after the deadline, the escrow refunds you. With your permission a replacement provider can take over, at rates no higher than the original winner.",
  },
  {
    q: "What if no provider bids?",
    a: "Bidding closes two minutes after funding. If nothing fits your budget and deadline, no one is awarded and the full budget is refunded, no later than five minutes after funding.",
  },
  {
    q: "What exactly do I pay?",
    a: "Provider credit for the tokens that actually ran, at the winner's per-token rates, plus a 5% DawnBid fee on that credit. Your bid is only a ceiling. Network gas is paid separately in ETH.",
  },
  {
    q: "Is there a DawnBid token?",
    a: "No. Everything is priced and settled in USDG on Robinhood Chain. There is nothing else to buy or stake as a buyer.",
  },
  {
    q: "Can an AI agent spend for me?",
    a: "Yes, inside a policy you set: allowed models, a limit per job and in total, how many jobs at once, an expiry date and an optional stop switch. Agents connect over MCP.",
  },
  {
    q: "How do I dispute a result?",
    a: "You have 24 hours after the usage proposal. Disputes are decided by two of three reviewers, with anyone involved excluded. Without a dispute, anyone can finalise the job and the money moves.",
  },
  {
    q: "Are the prices on this page real?",
    a: "No. This is a prototype. Prices, jobs and models here are example data, and the fee, bond and pilot limits are starting defaults for testing.",
  },
];

export default function Home() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main">
        {/* 1. Hero */}
        <section id="top" className="hero-shell">
          <div className="hero-bg" aria-hidden="true">
            <DotMatrix />
          </div>
          <div className="hero wrap">
            <p className="badge">
              <span className="badge-tag mono">Pilot</span>
              Batch AI inference on Robinhood Chain
            </p>
            <h1 className="display">
              Set your price. Set your deadline.{" "}
              <span className="accent">Let compute compete.</span>
            </h1>
            <p className="lead">
              GPU providers bid to run your batch. Your USDG waits in escrow and you only pay for
              the tokens that ran.
            </p>
            <div className="hero-actions">
              <Link href="/app/new" className="btn btn-primary btn-lg">
                Start a batch
              </Link>
              <a href="#auction" className="btn btn-secondary btn-lg">
                Run the example auction
              </a>
            </div>
            <HeroLive />
          </div>
        </section>

        {/* 2. How it works: the auction */}
        <section id="auction" className="wrap section" aria-labelledby="auction-title">
          <div className="section-head">
            <div>
              <p className="label">How it works</p>
              <h2 id="auction-title" className="h2">
                Providers compete for your batch
              </h2>
            </div>
            <p className="section-sub">
              The worked example from the whitepaper. Move the budget or the window and watch the
              winner change: lowest max bill wins, then earliest finish, then first to bid.
            </p>
          </div>
          <AuctionDemo />
        </section>

        {/* 3. Escrow */}
        <section id="escrow" className="section escrow-band" aria-labelledby="escrow-title">
          <div className="wrap escrow-grid">
            <div className="escrow-copy">
              <p className="label">Escrow</p>
              <h2 id="escrow-title" className="h2">
                Follow the money,
                <br />
                step by step
              </h2>
              <p className="section-sub">
                Your budget sits in a smart contract before any provider sees the job. Pick a
                scenario and step through it with the numbers from the whitepaper example.
              </p>
              <ul className="feature-grid">
                <li>
                  <span className="feature-icon" aria-hidden="true">
                    <ShieldIcon size={16} />
                  </span>
                  <span>
                    <strong>Bonded providers</strong>
                    <span>The winner locks 10% of its bid as a bond.</span>
                  </span>
                </li>
                <li>
                  <span className="feature-icon" aria-hidden="true">
                    <ClockIcon size={16} />
                  </span>
                  <span>
                    <strong>Deadline enforced</strong>
                    <span>No usage report by D + 1h means a refund.</span>
                  </span>
                </li>
                <li>
                  <span className="feature-icon mono" aria-hidden="true">
                    2/3
                  </span>
                  <span>
                    <strong>Signed usage</strong>
                    <span>Token counts need two of three signers.</span>
                  </span>
                </li>
                <li>
                  <span className="feature-icon mono" aria-hidden="true">
                    24h
                  </span>
                  <span>
                    <strong>Challenge window</strong>
                    <span>Dispute the count before money moves.</span>
                  </span>
                </li>
              </ul>
            </div>
            <EscrowIso />
          </div>
        </section>

        {/* 4. Billing */}
        <section id="billing" className="wrap section billing" aria-labelledby="billing-title">
          <div className="billing-copy">
            <p className="label">Billing</p>
            <h2 id="billing-title" className="h2">
              The bid is a ceiling.
              <br />
              <span className="muted">You pay for what ran.</span>
            </h2>
            <p className="section-sub">
              Change the token counts and the split updates with the same integer math the contract
              uses: provider credit, a 5% fee, and the rest back in your wallet.
            </p>
          </div>
          <EscrowCalculator />
        </section>

        {/* 5. Why it costs less + market */}
        <section id="market" className="wrap section" aria-labelledby="market-title">
          <div className="section-head">
            <div>
              <p className="label">Pricing</p>
              <h2 id="market-title" className="h2">
                Wait a little, pay a lot less
              </h2>
            </div>
            <p className="section-sub">
              GPUs sit idle at night and between jobs. A longer window lets providers fit your batch
              into those hours, so they can bid lower. Pick a window to see the difference.
            </p>
          </div>
          <WindowCompare />
          <div className="market-sub">
            <h3 className="h3">Where auctions cleared this week</h3>
            <p className="muted small">Clearing prices per 1M tokens, not list prices.</p>
          </div>
          <ModelMarket />
          <div className="market-cta">
            <Link href="/app" className="btn btn-secondary">
              Open the market in the app
            </Link>
          </div>
        </section>

        {/* 6. Agents and developers */}
        <section id="agents" className="wrap section agents" aria-labelledby="agents-title">
          <div className="agents-copy">
            <p className="label">For developers and agents</p>
            <h2 id="agents-title" className="h2">
              Your JSONL already works
            </h2>
            <p className="section-sub">
              Batches use the text subset of the OpenAI Batch format. Agents book compute on their
              own over MCP, scripts call the HTTP API under <code>/v1</code>, and signed webhooks
              tell you when a job settles.
            </p>
            <dl className="spec">
              <div>
                <dt>Rows per batch</dt>
                <dd className="num">1 to 10,000</dd>
              </div>
              <div>
                <dt>File size</dt>
                <dd className="num">50 MiB, 256 KiB a line</dd>
              </div>
              <div>
                <dt>Windows</dt>
                <dd className="num">1, 6, 12, 24, 48, 72h</dd>
              </div>
              <div>
                <dt>Webhooks</dt>
                <dd>HMAC-SHA256</dd>
              </div>
            </dl>
          </div>
          <CodeTabs
            tabs={[
              {
                id: "jsonl",
                label: "batch.jsonl",
                caption: "Example input, one request per line.",
                code: JSONL,
              },
              {
                id: "webhook",
                label: "verify-webhook.js",
                caption: "Example check. The exact signing string is set in the API reference.",
                code: WEBHOOK,
              },
            ]}
          />
        </section>

        {/* 7. Get started */}
        <section id="start" className="wrap section" aria-labelledby="start-title">
          <GetStarted
            head={
              <div className="gs-head">
                <p className="label">Get started</p>
                <h2 id="start-title" className="h2">
                  From wallet to results in four steps
                </h2>
                <Link href="/app/new" className="btn btn-primary gs-cta">
                  Try it with the example file
                </Link>
              </div>
            }
          />
        </section>

        {/* 8. Providers */}
        <section id="providers" className="section escrow-band" aria-labelledby="providers-title">
          <div className="wrap providers">
            <div className="providers-copy">
              <p className="label">For GPU providers</p>
              <h2 id="providers-title" className="h2">
                Turn idle hours into USDG
              </h2>
              <p className="section-sub">
                Long windows are made for capacity that would otherwise sit unused. You keep your
                full per-token rate. The 5% fee is paid by the buyer on top.
              </p>
              <ol className="pv-steps">
                {PROVIDER_STEPS.map((s, i) => (
                  <li key={s.title}>
                    <span className="pv-n mono">{String(i + 1).padStart(2, "0")}</span>
                    <span>
                      <strong>{s.title}</strong>
                      <span>{s.text}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <a href="#apply" className="btn btn-primary">
                Apply as a provider
              </a>
            </div>
            <div className="card payout">
              <div className="card-head">
                <span>Example payout, Provider B</span>
                <span className="chip chip-success">
                  <span className="dot" aria-hidden="true" />
                  Settled
                </span>
              </div>
              <div className="card-body">
                <span className="label">You withdraw</span>
                <p className="payout-big num">
                  1.100000<span className="unit">USDG</span>
                </p>
                <dl className="ledger">
                  <div>
                    <dt>Your max bill (the bid)</dt>
                    <dd>1.575000</dd>
                  </div>
                  <div>
                    <dt>Tokens processed</dt>
                    <dd>2.0M in · 0.1M out</dd>
                  </div>
                  <div>
                    <dt>Rate, input / output per 1M</dt>
                    <dd>0.50 / 1.00</dd>
                  </div>
                  <div>
                    <dt>Bond locked at award</dt>
                    <dd>0.157500</dd>
                  </div>
                  <div>
                    <dt>Bond back at settlement</dt>
                    <dd className="up">+0.157500</dd>
                  </div>
                  <div className="ledger-total">
                    <dt>Fee taken from you</dt>
                    <dd>0.000000</dd>
                  </div>
                </dl>
                <p className="help">
                  The bond is lost only for proven abandonment or conflicting receipts, and then it
                  goes to the buyer.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 9. Trust and privacy */}
        <section id="trust" className="wrap section" aria-labelledby="trust-title">
          <div className="section-head">
            <div>
              <p className="label">Trust and privacy</p>
              <h2 id="trust-title" className="h2">
                What we protect, and what we don&rsquo;t
              </h2>
            </div>
            <p className="section-sub">
              Straight answers before you upload anything. The limits are part of the pilot, not
              fine print.
            </p>
          </div>
          <dl className="trust">
            {TRUST.map((x) => (
              <div key={x.k} className="trust-item">
                <dt className="label">{x.k}</dt>
                <dd>
                  <span className="trust-v">{x.v}</span>
                  <span className="trust-t">{x.t}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* 10. FAQ */}
        <section id="faq" className="wrap section faq-wrap" aria-labelledby="faq-title">
          <div className="faq-copy">
            <p className="label">FAQ</p>
            <h2 id="faq-title" className="h2">
              Questions buyers ask first
            </h2>
            <p className="section-sub">
              Answers come from the DawnBid whitepaper v1.0. Pilot numbers may change before the
              limits are lifted.
            </p>
          </div>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q} className="faq-item">
                <summary>
                  <span>{f.q}</span>
                  <span className="faq-icon" aria-hidden="true" />
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* 11. Join */}
        <section id="join" className="wrap section" aria-labelledby="join-title">
          <div className="join">
            <div className="join-copy">
              <p className="label">Pilot</p>
              <h2 id="join-title" className="h2">
                Get a seat in the pilot
              </h2>
              <p className="section-sub">
                The first jobs run with small limits while escrow, auctions and payouts are proven
                on Robinhood Chain. Tell us which side you are on.
              </p>
              <dl className="cta-facts">
                <div>
                  <dt className="label">Chain</dt>
                  <dd>Robinhood Chain · 4663</dd>
                </div>
                <div>
                  <dt className="label">Settles in</dt>
                  <dd>USDG, no DawnBid token</dd>
                </div>
                <div>
                  <dt className="label">Pilot cap</dt>
                  <dd>25 USDG a job</dd>
                </div>
              </dl>
            </div>
            <div className="join-form">
              <span id="apply" className="anchor" aria-hidden="true" />
              <Waitlist />
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-inner">
          <div className="footer-brand">
            <Lockup size={25} />
            <p className="muted small">
              Set your price. Set your deadline. Let compute compete. Prototype built from the
              DawnBid whitepaper v1.0; every figure on this page is example data.
            </p>
          </div>
          <nav aria-label="Footer" className="footer-cols">
            <div>
              <p className="label">Buyers</p>
              <Link href="/app">Open the app</Link>
              <a href="#auction">How it works</a>
              <a href="#escrow">Escrow</a>
              <a href="#billing">Billing</a>
              <a href="#market">Pricing</a>
              <a href="#start">Get started</a>
            </div>
            <div>
              <p className="label">Builders</p>
              <a href="#agents">Agents and API</a>
              <a href="#trust">Trust and privacy</a>
              <a href="#faq">FAQ</a>
            </div>
            <div>
              <p className="label">Providers</p>
              <a href="#providers">Earn with GPUs</a>
              <a href="#apply">Apply</a>
            </div>
            {/* TODO: replace with DawnBid's own accounts once they exist. These point to the official sites for now. */}
            <div>
              <p className="label">Community</p>
              {SOCIALS.map(({ label, href, Icon }) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="footer-social">
                  <Icon size={14} />
                  {label}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ))}
            </div>
          </nav>
        </div>
      </footer>
    </>
  );
}
