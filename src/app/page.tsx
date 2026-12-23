import "./landing.css";
import "./landing-line.css";
import "./landing-scenes.css";
import "./landing-work.css";
import "./landing-escrow.css";
import "./landing-thread.css";
import { StartLink } from "@/components/lp/OpenApp";
import Link from "next/link";
import { Lockup } from "@/components/Logo";
import { SOCIALS } from "@/components/Socials";
import { BidRace } from "@/components/lp/BidRace";
import { BidZoom } from "@/components/lp/BidZoom";
import { EscrowStacks } from "@/components/lp/EscrowStacks";
import { FileSheets } from "@/components/lp/FileSheets";
import { LineHero } from "@/components/lp/LineHero";
import { LpNav } from "@/components/lp/LpNav";
import { SectionHead } from "@/components/lp/SectionHead";
import { AgentConsole } from "@/components/lp/AgentConsole";
import { Odometer } from "@/components/lp/Odometer";
import { StartCta } from "@/components/lp/StartCta";
import { Thread } from "@/components/lp/Thread";
import { ProviderGlobe } from "@/components/lp/ProviderGlobe";
import { RateHours } from "@/components/lp/RateHours";
import { Words } from "@/components/lp/Words";
import { WorkHours } from "@/components/lp/WorkHours";
import { Intro } from "@/components/lp/Intro";

// Answers come from the whitepaper v1.0, cut down to the part a buyer needs.
const FAQ = [
  {
    q: "Can the provider see my prompts?",
    a: "Only the provider that runs your rows can. The pilot takes public or non-sensitive text only.",
  },
  {
    q: "What if my batch is late?",
    a: "If no usage is reported one hour after your deadline, escrow refunds you. You can also allow a replacement provider, at the same rate or lower.",
  },
  {
    q: "What if nobody bids?",
    a: "You get the full budget back within five minutes.",
  },
  {
    q: "Is there a Dawnbid token?",
    a: "No. You pay in USDG on Robinhood Chain, and gas in ETH.",
  },
  {
    q: "How do I dispute a result?",
    a: "Challenge it within 24 hours of the usage report. Two of three reviewers decide, none of them involved in the job.",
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
        {/* 1. Opening: three bids, one of them wins */}
        <section className="lp-open" aria-labelledby="open-title">
          <div className="lp-copy">
            <a href="#auction" className="lp-chip">
              <span>Example auction</span>
              {/* The budget, then bid A, then bid B: the price falls as bids come in. */}
              <span className="lp-chip-v mono">
                <Odometer value="1.575" from={["2.000", "1.890"]} /> USDG <span aria-hidden="true">›</span>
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
            <p className="lp-context">GPU providers bid to run your AI batch. The cheapest one on time wins.</p>
            <div className="lp-action">
              <StartLink href="/app/new" className="lp-btn lp-btn-primary lp-btn-lg">
                Start a batch
              </StartLink>
              <a href="#zoom" className="lp-btn lp-btn-lg">
                How it works
              </a>
            </div>
            <a href="#stack" className="lp-aside">
              Or let your agent post it over MCP <span aria-hidden="true">›</span>
            </a>
          </div>
          <div className="lp-vis">
            <LineHero />
          </div>
        </section>

        {/* 2. The same auction, told by scrolling; it ends in the green of the next section */}
        <BidZoom />

        {/* 3. Try it: change the deadline, the winner changes */}
        <section id="auction" data-theme="dark" className="lp-sec lp-sec-wide ln-deep" aria-labelledby="auction-title">
          <BidRace head={<SectionHead id="auction-title" title="Change the deadline." dim="The winner changes too." />} />
        </section>

        {/* 4. What to send */}
        <section id="work" className="lp-sec" aria-labelledby="work-title">
          <WorkHours head={<SectionHead id="work-title" title="Send the work" dim="that can wait until morning." />} />
        </section>

        {/* 5. The file: picture first, words second */}
        <section id="how" className="lp-sec" aria-labelledby="how-title">
          <div className="ln-duo is-flip">
            <FileSheets />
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

        {/* 6. Where the money goes: the stacks add up by sight */}
        <section id="money" className="lp-sec" aria-labelledby="money-title">
          <div className="ln-duo">
            <SectionHead
              id="money-title"
              title="Pay only for what runs."
              dim="Escrow sends back the rest."
              text="You pay the winning rate for the tokens your job uses, plus a 5% fee."
            />
            <EscrowStacks />
          </div>
        </section>

        {/* 7. Rates: one rule across the night, and the price falls with every step */}
        <section id="rates" data-theme="dark" className="lp-sec rs-night" aria-labelledby="rates-title">
          <RateHours head={<SectionHead id="rates-title" title="More time, lower rates." />} />
        </section>

        {/* 8. Scripts and agents: heading row, then the console */}
        <section id="stack" className="lp-sec" aria-labelledby="stack-title">
          <div className="st-in">
            <SectionHead id="stack-title" title="Let your agent run it." dim="Inside limits you set." />
            <AgentConsole />
          </div>
        </section>

        {/* 9. The other side: providers around the globe, and how to join */}
        <section id="providers" className="lp-sec" aria-labelledby="providers-title">
          <ProviderGlobe
            head={<SectionHead id="providers-title" title="Got idle GPUs?" dim="Bid on batches, get paid in USDG." />}
          />
        </section>

        {/* 10. Questions */}
        <section id="faq" className="lp-sec" aria-labelledby="faq-title">
          <div className="lp-faq">
            <SectionHead id="faq-title" title="Questions" />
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

        {/* 11. Continue */}
        <section id="start" className="lp-sec go-strip" aria-labelledby="start-title">
          <StartCta />
        </section>
      </main>
      {/* One object that turns into the next section's picture as you scroll */}
      <Thread />

      <footer className="lp-foot">
        <div className="lp-foot-brand">
          <Lockup size={22} />
          <p>Prototype. Prices and jobs are example data.</p>
        </div>
        <nav aria-label="Footer" className="lp-foot-links">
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
