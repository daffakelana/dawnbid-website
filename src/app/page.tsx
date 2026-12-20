import "./landing.css";
import { OpenApp, StartLink } from "@/components/lp/OpenApp";
import { Fragment, type CSSProperties } from "react";
import Link from "next/link";
import { Lockup } from "@/components/Logo";
import { SOCIALS } from "@/components/Socials";
import { Reveal } from "@/components/lp/Reveal";
import { AuctionRace } from "@/components/lp/AuctionRace";
import { LpNav } from "@/components/lp/LpNav";
import { SectionHead } from "@/components/lp/SectionHead";
import { AgentConsole } from "@/components/lp/AgentConsole";
import { StartCta } from "@/components/lp/StartCta";
import { FloatGroup, FloatStill } from "@/components/lp/Float3D";
import { HeroRender } from "@/components/lp/HeroRender";
import { Odometer } from "@/components/lp/Odometer";
import { RateChart } from "@/components/lp/RateChart";
import { Words } from "@/components/lp/Words";
import { Intro } from "@/components/lp/Intro";

// The worked example from whitepaper §8, exact. The coin stacks round to whole coins.
const COINS = [
  { k: "You fund", v: "2.000", n: 20, tone: "" as const },
  { k: "Job cost", v: "1.155", n: 12, tone: "paid" as const },
  { k: "Back to you", v: "0.845", n: 8, tone: "back" as const },
];

// Supplier onboarding, whitepaper section 4, cut to what a provider does.
const PROVIDER_STEPS = [
  { t: "Connect a runner", d: "It makes outbound connections only, and you prove control of a payout wallet." },
  { t: "Pass the benchmark", d: "Format, context and speed tests decide whether the deployment is approved." },
  { t: "Post a USDG bond", d: "Collateral backs every award. It is locked per job and freed when the job settles." },
  { t: "Bid, or post your rates", d: "Bid on one batch, or publish rates and hours and let matching batches come to you." },
];

// Answers come from the whitepaper v1.0, cut down to the part a buyer needs.
const FAQ = [
  {
    q: "Can the provider see my prompts?",
    a: "The winning provider can read the rows it runs. Other bidders cannot. That is why the pilot takes public or non-sensitive text only.",
  },
  {
    q: "What if my batch is late?",
    a: "If the provider has not reported usage one hour after your deadline, escrow refunds you. You can also let a replacement provider take over, at rates no higher than the winner's.",
  },
  {
    q: "What if nobody bids?",
    a: "Bidding closes two minutes after you fund. If no bid fits your budget and deadline, you get the full budget back within five minutes.",
  },
  {
    q: "Is there a Dawnbid token?",
    a: "No. Everything is priced and settled in USDG on Robinhood Chain. Network gas is paid in ETH.",
  },
  {
    q: "How do I dispute a result?",
    a: "You have 24 hours after the usage report. Two of three reviewers decide, and nobody involved in the job can review it.",
  },
  {
    q: "Are the prices on this page real?",
    a: "No. This is a prototype. Prices and jobs are example data, and the fee, bond and pilot limits are starting values for testing.",
  },
];

export default function Home() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <LpNav />
      {/* After the nav: its script measures where the nav mark sits. */}
      <Intro />

      <main id="main" className="lp">
        {/* 1. Opening: the job, taken apart */}
        <section className="lp-open" aria-labelledby="open-title">
          <div className="lp-copy">
            <a href="#auction" className="lp-chip">
              <span>Example auction</span>
              {/* The budget, then bid A, then bid B: the price falls as bids come in. */}
              <span className="lp-chip-v mono">
                <Odometer value="1.575" from={["2.000", "1.890"]} /> USDG ›
              </span>
            </a>
            {/* Words rise from under the line one after another (Words.tsx); the
                heading keeps the whole sentence as its name. */}
            <h1 id="open-title" className="lp-title" aria-label="Set your price. Set your deadline. Let compute compete.">
              <span aria-hidden="true">
                <span className="lp-t1">
                  <Words text="Set your price." />
                </span>{" "}
                <span className="lp-t2">
                  <Words text="Set your deadline." start={3} />
                </span>{" "}
                <span className="lp-accent">
                  <Words text="Let compute compete." start={6} />
                </span>
              </span>
            </h1>
            <p className="lp-context">
              GPU providers bid to run your AI batch. The cheapest one that finishes on time wins.
            </p>
            <div className="lp-action">
              <StartLink href="/app/new" className="lp-btn lp-btn-primary lp-btn-lg">
                Start a batch
              </StartLink>
              <a href="#auction" className="lp-btn lp-btn-lg">
                See how bidding works
              </a>
            </div>
            <a href="#stack" className="lp-aside">
              Or let your agent post it over MCP <span aria-hidden="true">›</span>
            </a>
          </div>
          <div className="lp-vis">
            <HeroRender />
          </div>
        </section>

        {/* 2. Try it: the auction, full width */}
        <section id="auction" className="lp-sec lp-sec-wide" aria-labelledby="auction-title">
          <AuctionRace
            head={
              <SectionHead
                id="auction-title"
                title="Three bids, one winner."
                dim="The cheapest one that finishes in time."
              />
            }
          />
        </section>

        {/* 3. Where the money goes: the stacks add up by sight */}
        <section id="money" className="lp-sec" aria-labelledby="money-title">
          <SectionHead
            id="money-title"
            title="Your money waits in escrow."
            dim="You pay for what ran. The rest comes back."
            wide
            className="sh-stack"
          />
          <Reveal className="cm" threshold={0.25}>
            <FloatGroup className="cm-row" ctl="top">
              {COINS.map((c, i) => (
                <Fragment key={c.k}>
                  {i > 0 && (
                    <span className="cm-op" aria-hidden="true" style={{ "--i": i - 0.5 } as CSSProperties}>
                      {i === 1 ? "=" : "+"}
                    </span>
                  )}
                  <figure className={`cm-col is-${c.tone || "fund"}`} style={{ "--i": i } as CSSProperties}>
                    <FloatStill name={`coins-${c.tone || "fund"}`} alt={`A stack of ${c.n} coins`} className="r3-coin" />
                    <figcaption>
                      <span className="cm-v num">
                        <Odometer value={c.v} roll /> <span className="cm-unit">USDG</span>
                      </span>
                      <span className="cm-k">{c.k}</span>
                    </figcaption>
                  </figure>
                </Fragment>
              ))}
            </FloatGroup>
            <div className="cm-base">
              <p className="cm-safe">No bid, or a missed deadline: all 2.000 USDG comes back.</p>
              <p className="cm-foot">Example job. 1 coin ≈ 0.10 USDG</p>
            </div>
          </Reveal>
        </section>

        {/* 4. Rates: pick a deadline, every model redraws */}
        <section id="rates" className="lp-sec" aria-labelledby="rates-title">
          <SectionHead
            id="rates-title"
            title="More time, lower rates."
            dim="Providers fill idle hours with long-deadline batches, so they bid lower."
            wide
            className="sh-stack"
          />
          <RateChart />
        </section>

        {/* 5. What you send: picture first, words second */}
        <section id="how" className="lp-sec" aria-labelledby="how-title">
          <div className="lp-split lp-split-flip">
            <FloatGroup className="r3-file">
              <FloatStill name="batch-file" alt="Five stacked sheets of a batch file. The top sheet shows six request lines." />
            </FloatGroup>
            <SectionHead
              id="how-title"
              title="One file in."
              dim="Results out before your deadline."
              text="Upload a JSONL file in the OpenAI Batch format, one request per line. A file built for OpenAI's Batch API needs no changes."
              facts={[
                { v: "10,000", k: "requests per file" },
                { v: "50 MiB", k: "per file" },
                { v: "1 to 72 h", k: "delivery window" },
              ]}
              link={{ href: "/app/new", label: "Upload a batch" }}
            />
          </div>
        </section>

        {/* 6. Scripts and agents: a dark band across the page */}
        <section id="stack" className="lp-sec lp-band" data-theme="dark" aria-labelledby="stack-title">
          <div className="lp-band-in">
            <div className="st-head">
              <SectionHead id="stack-title" title="Let your agent run it." dim="Inside limits you set." className="sh-stack" />
              <p className="st-side">Agents use MCP. Scripts use the HTTP API. Both stop at the limits in your policy.</p>
            </div>
            <AgentConsole />
          </div>
        </section>

        {/* 7. The other side: the rack, then the steps */}
        <section id="providers" className="lp-sec" aria-labelledby="providers-title">
          <div className="lp-split lp-split-flip">
            <FloatGroup className="r3-prov">
              <FloatStill
                name="provider-rack"
                alt="A server rack of seven units with the top unit lit green, next to a stack of six green USDG coins."
              />
            </FloatGroup>
            <div className="pv">
              <SectionHead id="providers-title" title="Got idle GPUs?" dim="Bid on batches, get paid in USDG." />
              <Reveal className="pv-list" threshold={0.3}>
                <ol className="pv-steps">
                  {PROVIDER_STEPS.map((s, i) => (
                    <li key={s.t} style={{ "--i": i } as CSSProperties}>
                      <span className="pv-n num" aria-hidden="true">
                        {i + 1}
                      </span>
                      <div>
                        <h3 className="pv-t">{s.t}</h3>
                        <p className="pv-d">{s.d}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </Reveal>
            </div>
          </div>
        </section>

        {/* 8. Questions */}
        <section id="faq" className="lp-sec" aria-labelledby="faq-title">
          <div className="lp-faq">
            <SectionHead id="faq-title" title="Questions" dim="before you fund a batch." />
            <div className="lp-faq-list">
              {FAQ.map((f) => (
                <details key={f.q} className="lp-faq-item">
                  <summary>
                    {f.q}
                    <span className="lp-faq-icon" aria-hidden="true" />
                  </summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 9. Continue */}
        <section id="start" className="lp-sec go-strip" aria-labelledby="start-title">
          <StartCta />
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-foot-brand">
          <Lockup size={22} />
          <p>Prototype built from the whitepaper v1.0. Prices and jobs on this page are example data.</p>
        </div>
        <nav aria-label="Footer" className="lp-foot-links">
          <a href="#auction">The auction</a>
          <a href="#money">Pricing</a>
          <a href="#how">Send a batch</a>
          <a href="#providers">Providers</a>
          <a href="#stack">Agents and API</a>
          <a href="#faq">FAQ</a>
          <OpenApp className="lp-linkbtn" />
          <Link href="/design-system">Design system</Link>
          {/* TODO: replace with Dawnbid's own accounts once they exist. These point to the official sites for now. */}
          {SOCIALS.map(({ label, href }) => (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer">
              {label}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ))}
        </nav>
      </footer>
    </>
  );
}
