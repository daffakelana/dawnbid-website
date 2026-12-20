import "../landing.css";
import "./design-system.css";
import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { Lockup, LogoMark } from "@/components/Logo";
import { LpNav } from "@/components/lp/LpNav";
import { DsTabs } from "@/components/ds/DsTabs";
import { TokenRows, type Token } from "@/components/ds/TokenRows";
import { MotionDemo } from "@/components/ds/MotionDemo";
import { DeadlinePicker } from "@/components/ds/DeadlinePicker";

const DESCRIPTION = "The logo, colours, type, banners and videos that make Dawnbid look like Dawnbid.";

export const metadata: Metadata = {
  title: "Design system · Dawnbid",
  description: DESCRIPTION,
  // Its own title replaces the site's openGraph block whole, so the picture is named again here.
  openGraph: {
    title: "Design system · Dawnbid",
    description: DESCRIPTION,
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "Dawnbid. Set your budget. Make GPUs compete.",
      },
    ],
  },
};

// Layout from docs/analisis-design-system.md: light and dark side by side
// (Supabase), asset stages with a download bar (Linear), colour by job
// (Mentha). One section per tab, tabs in a row under the nav.
type Theme = "light" | "dark";
const THEMES: Theme[] = ["light", "dark"];

// Each logo shape on a light and a dark ground. The marks follow the logo
// picker in the nav; the files are for Logo 1 only, so CSS hides them otherwise.
const LOGOS: { k: string; files: Record<Theme, string>; art: ReactNode }[] = [
  {
    k: "Lockup",
    files: { light: "/brand/dawnbid-lockup.svg", dark: "/brand/dawnbid-lockup-dark.svg" },
    art: <Lockup size={44} />,
  },
  {
    k: "Mark",
    files: { light: "/brand/dawnbid-mark.svg", dark: "/brand/dawnbid-mark-dark.svg" },
    art: <LogoMark size={64} />,
  },
  {
    k: "App icon",
    files: { light: "/brand/dawnbid-app-icon.svg", dark: "/brand/dawnbid-app-icon-dark.svg" },
    art: (
      <span className="ds-icon">
        <LogoMark size={32} />
      </span>
    ),
  },
  {
    k: "One colour",
    files: { light: "/brand/dawnbid-mark-black.svg", dark: "/brand/dawnbid-mark-white.svg" },
    art: (
      <span className="ds-mono">
        <LogoMark size={64} />
      </span>
    ),
  },
];

const BRAND: Token[] = [
  { name: "--brand", use: "Links, the section tick, the winning bid", on: "--bg" },
  { name: "--brand-btn", use: "The one primary button in a view" },
  { name: "--on-brand", use: "Text on the primary button", on: "--brand-btn" },
  { name: "--logo-shade", use: "Logo, dark face. Nothing else" },
  { name: "--logo-mark", use: "Logo, middle face. Nothing else" },
  { name: "--logo-light", use: "Logo, light face. Nothing else" },
  { name: "--brand-soft", use: "Behind a chosen row or a brand chip" },
];

const NEUTRALS: Token[] = [
  { name: "--bg-2", use: "Wells: inputs, tracks, the deeper bands" },
  { name: "--bg", use: "The page" },
  { name: "--surface", use: "Cards and panels" },
  { name: "--surface-3", use: "Hover, the chosen tab" },
  { name: "--line", use: "Hairlines between things" },
  { name: "--line-3", use: "Control edges on hover" },
  { name: "--text", use: "Headings, numbers, body", on: "--bg" },
  { name: "--text-2", use: "Supporting text", on: "--bg" },
  { name: "--text-3", use: "Labels, units, the grey half of a heading", on: "--bg" },
];

const STATUS: Token[] = [
  { name: "--green", use: "Done, paid, refunded", on: "--green-soft" },
  { name: "--amber", use: "Waiting, bidding", on: "--amber-soft" },
  { name: "--red", use: "Late, failed, disputed", on: "--red-soft" },
];

// Share of a typical screen, measured by eye from the landing page.
const SHARE = [
  { k: "Ground", v: 74, c: "var(--bg)" },
  { k: "Surface", v: 12, c: "var(--surface-3)" },
  { k: "Ink", v: 9, c: "var(--text)" },
  { k: "Lines", v: 3, c: "var(--line-3)" },
  { k: "Green", v: 2, c: "var(--brand)" },
];

// Every face the site sets, most used first. Satoshi is only the wordmark,
// but the logo needs it.
const FAMILIES = [
  {
    name: "Inter",
    role: "Headings, text, buttons",
    src: "Google Fonts, SIL OFL. Bundled with the site.",
    cls: "ds-f-sans",
  },
  {
    name: "Palatino Linotype",
    role: "Titles and banners",
    src: "System font. Falls back to Book Antiqua, URW Palladio, serif.",
    cls: "ds-f-serif",
  },
  { name: "Satoshi", role: "The wordmark", src: "Fontshare, free licence. Weight 700.", cls: "ds-f-brand" },
  { name: "Paper Mono", role: "Labels, prices, IDs", src: "Paper, SIL OFL. Bundled with the site.", cls: "ds-f-mono" },
];

// X headers, 1500 × 500. Light by day, dark by night.
const BANNERS: { theme: Theme; file: string; title: string; alt: string }[] = [
  {
    theme: "light",
    file: "light-one-upload",
    title: "10,000 AI requests. One upload.",
    alt: "Light banner: “10,000 AI requests. One upload.” A twisted stack of request files topped by a green file. Use your existing OpenAI Batch file.",
  },
  {
    theme: "light",
    file: "light-idle-gpus",
    title: "Got idle GPUs?",
    alt: "Light banner: “Got idle GPUs? Bid on AI batches and get paid in USDG.” A silver and green graphics card with a green cable.",
  },
  {
    theme: "light",
    file: "light-budget",
    title: "Your budget isn’t your bill.",
    alt: "Light banner: “Your budget isn’t your bill. Pay for your AI batch. Keep the rest.” Green coins falling beside an open vault full of coins.",
  },
  {
    theme: "dark",
    file: "dark-lowest-bid",
    title: "Why did the lowest GPU bid lose?",
    alt: "Dark banner: “Why did the lowest GPU bid lose? Because your deadline matters.” Two race cars at a finish line: the grey one at 1.260 USDG arrives too late, the green one at 1.575 USDG wins.",
  },
  {
    theme: "dark",
    file: "dark-compete",
    title: "Set your budget. Make GPUs compete.",
    alt: "Dark banner: “Set your budget. Make GPUs compete. Get the lowest bid that meets your deadline.” Three stacked GPU chips with bids: 1.890 higher, 1.575 winner in green, 1.260 too late.",
  },
  {
    theme: "dark",
    file: "dark-7am",
    title: "Need 10,000 headlines classified by 7 AM?",
    alt: "Dark banner: “Need 10,000 headlines classified by 7 AM? Set your budget. The lowest on-time GPU bid wins.” A green flip clock at 07:00 on a pile of newspapers.",
  },
];

const DURATIONS = [
  { k: "Hover, press", v: "150 ms", n: "ease. Press scales to 0.97" },
  { k: "Reveal on scroll", v: "500 ms", n: "Dawnbid ease. Heading first" },
  { k: "Stagger step", v: "24–90 ms", n: "Shrinks down the list" },
];

function Sec({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="ds-sec" aria-labelledby={`${id}-title`}>
      <header className="ds-sec-head">
        <h2 id={`${id}-title`} className="lp-h2">
          {title}
        </h2>
      </header>
      {children}
    </section>
  );
}

function Sub({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="ds-sub">
      <div className="ds-sub-head">
        <h3 className="ds-h3">{title}</h3>
        {aside}
      </div>
      {children}
    </div>
  );
}

/** One asset on its ground, with its name and file underneath (Linear, Supabase). */
function Stage({ theme, label, file, children }: { theme: Theme; label: string; file?: string; children: ReactNode }) {
  return (
    <figure className="ds-stage">
      <div className="ds-stage-art ds-t" data-theme={theme}>
        {children}
      </div>
      <figcaption className="ds-stage-bar">
        <span>{label}</span>
        {file && <Download file={file} />}
      </figcaption>
    </figure>
  );
}

function Download({ file }: { file: string }) {
  return (
    <a href={file} download className="ds-dl">
      {file.split(".").pop()}
      <span className="sr-only">: download {file.split("/").pop()}</span>
      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
        <path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </a>
  );
}

export default function DesignSystem() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <LpNav away />

      <main id="main" className="lp ds">
        <section className="ds-open" aria-labelledby="ds-title">
          <div className="ds-open-copy">
            <h1 id="ds-title" className="lp-title">
              Design system
            </h1>
            <div className="ds-open-side">
              <p className="lp-context">{DESCRIPTION}</p>
              <div className="ds-open-cta">
                <a href="#logo" className="lp-btn lp-btn-primary">
                  Get the logo
                </a>
                <Link href="/" className="lp-btn">
                  Back to the site
                </Link>
              </div>
            </div>
          </div>
        </section>

        <DsTabs
          tabs={[
            {
              id: "logo",
              label: "Logo",
              panel: (
                <Sec id="logo" title="Logo">
                  <div className="ds-pairs ds-logos">
                    {LOGOS.flatMap((l) =>
                      THEMES.map((t) => (
                        <Stage key={`${l.k}-${t}`} theme={t} label={`${l.k} · ${t}`} file={l.files[t]}>
                          {l.art}
                        </Stage>
                      )),
                    )}
                  </div>
                </Sec>
              ),
            },
            {
              id: "colour",
              label: "Colour",
              panel: (
                <Sec id="colour" title="Colour">
                  <div className="ds-layers">
                    {THEMES.map((t) => (
                      <figure key={t} className="ds-stage">
                        <div className="ds-layer ds-t" data-theme={t}>
                          <span className="ds-layer-k mono">--bg · page</span>
                          <div className="ds-layer-card">
                            <span className="ds-layer-k mono">--surface · card</span>
                            <p className="ds-layer-t">Classify 10,000 headlines</p>
                            <p className="ds-layer-s">Winning bid 1.58 USDG</p>
                            <div className="ds-layer-well">
                              <span className="mono">--bg-2 · field</span>
                              <span className="num">2.00</span>
                            </div>
                            <span className="ds-layer-btn">Start a batch</span>
                          </div>
                        </div>
                        <figcaption className="ds-stage-bar">
                          <span>{t === "light" ? "Light" : "Dark"}: ground, card, field, one green button</span>
                        </figcaption>
                      </figure>
                    ))}
                  </div>

                  <Sub title="Brand green">
                    <TokenRows tokens={BRAND} caption="Brand colour tokens" />
                  </Sub>

                  <Sub title="Neutrals">
                    <TokenRows tokens={NEUTRALS} caption="Neutral colour tokens" />
                  </Sub>

                  <Sub title="Status">
                    <div className="ds-chips">
                      <span className="chip chip-success">
                        <span className="dot" aria-hidden="true" />
                        Paid
                      </span>
                      <span className="chip chip-warning">
                        <span className="dot" aria-hidden="true" />
                        Bidding
                      </span>
                      <span className="chip chip-danger">
                        <span className="dot" aria-hidden="true" />
                        Too late
                      </span>
                      <span className="chip chip-neutral">Draft</span>
                    </div>
                    <TokenRows tokens={STATUS} caption="Status colour tokens" />
                  </Sub>

                  <Sub title="How much of each">
                    <div className="ds-share" role="img" aria-label="On a typical screen: ground 74 percent, surfaces 12, ink 9, lines 3, green 2.">
                      {SHARE.map((s) => (
                        <span key={s.k} className="ds-share-seg" style={{ flexGrow: s.v, "--c": s.c } as CSSProperties} />
                      ))}
                    </div>
                    <ul className="ds-share-legend" aria-hidden="true">
                      {SHARE.map((s) => (
                        <li key={s.k}>
                          <span className="ds-share-dot" style={{ "--c": s.c } as CSSProperties} />
                          {s.k} <span className="num">{s.v}%</span>
                        </li>
                      ))}
                    </ul>
                  </Sub>
                </Sec>
              ),
            },
            {
              id: "type",
              label: "Type",
              panel: (
                <Sec id="type" title="Type">
                  <div className="ds-fams">
                    {FAMILIES.map((f) => (
                      <div key={f.name} className="ds-fam">
                        <span className={`ds-fam-aa ${f.cls}`} aria-hidden="true">
                          Aa
                        </span>
                        <p className={`ds-fam-name ${f.cls}`}>{f.name}</p>
                        <p className="ds-fam-role">{f.role}</p>
                        <p className="ds-fam-src">{f.src}</p>
                      </div>
                    ))}
                  </div>
                </Sec>
              ),
            },
            {
              id: "banners",
              label: "Banners",
              panel: (
                <Sec id="banners" title="Banners">
                  {THEMES.map((t) => (
                    <Sub key={t} title={t === "light" ? "Light" : "Dark"} aside={<span className="ds-size mono">1500 × 500</span>}>
                      <div className="ds-banners">
                        {BANNERS.filter((b) => b.theme === t).map((b) => (
                          <figure key={b.file} className="ds-stage">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img className="ds-banner" src={`/brand/banners/${b.file}.webp`} alt={b.alt} width={1500} height={500} loading="lazy" />
                            <figcaption className="ds-stage-bar">
                              <span>{b.title}</span>
                              <Download file={`/brand/banners/${b.file}.png`} />
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                    </Sub>
                  ))}
                </Sec>
              ),
            },
            {
              id: "video",
              label: "Video",
              panel: (
                <Sec id="video" title="Video">
                  <Sub title="Launch" aside={<span className="ds-size mono">1920 × 1080 · 0:35</span>}>
                    <figure className="ds-stage">
                      <video
                        className="ds-video"
                        src="/brand/video/dawnbid-launch.mp4"
                        poster="/brand/video/dawnbid-launch-poster.jpg"
                        width={1920}
                        height={1080}
                        controls
                        playsInline
                        preload="none"
                      />
                      <figcaption className="ds-stage-bar">
                        <span>Launch video · music and voice</span>
                        <Download file="/brand/video/dawnbid-launch.mp4" />
                      </figcaption>
                    </figure>
                  </Sub>
                  <Sub title="App demo" aside={<span className="ds-size mono">1920 × 1080 · 0:36</span>}>
                    <figure className="ds-stage">
                      <video
                        className="ds-video"
                        src="/brand/video/dawnbid-app-demo.mp4"
                        poster="/brand/video/dawnbid-app-demo-poster.jpg"
                        width={1920}
                        height={1080}
                        controls
                        playsInline
                        preload="none"
                      />
                      <figcaption className="ds-stage-bar">
                        <span>App demo · music, voice and clicks</span>
                        <Download file="/brand/video/dawnbid-app-demo.mp4" />
                      </figcaption>
                    </figure>
                  </Sub>
                </Sec>
              ),
            },
            {
              id: "motion",
              label: "Motion",
              panel: (
                <Sec id="motion" title="Motion">
                  <MotionDemo />
                  <table className="ds-scale ds-dur">
                    <caption className="sr-only">Durations</caption>
                    <tbody>
                      {DURATIONS.map((d) => (
                        <tr key={d.k}>
                          <th scope="row">{d.k}</th>
                          <td className="mono">{d.v}</td>
                          <td className="ds-use">{d.n}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Sec>
              ),
            },
            {
              id: "components",
              label: "Components",
              panel: (
                <Sec id="components" title="Components">
                  <div className="ds-cells">
                    <div className="ds-cell">
                      <div className="ds-cell-art">
                        <span className="lp-btn lp-btn-primary">Start a batch</span>
                        <span className="lp-btn">Open the app</span>
                        <span className="lp-btn lp-btn-sm">Menu</span>
                      </div>
                      <p className="ds-cell-k">Buttons</p>
                      <p className="ds-cell-d">38 px, radius 9. Green for the one main action.</p>
                    </div>
                    <div className="ds-cell">
                      <div className="ds-cell-art">
                        <DeadlinePicker />
                      </div>
                      <p className="ds-cell-k">Segmented control</p>
                      <p className="ds-cell-d">One choice from a few. Arrow keys move it.</p>
                    </div>
                    <div className="ds-cell">
                      <div className="ds-cell-art">
                        <div className="field ds-field">
                          <label htmlFor="ds-budget">Max budget</label>
                          <div className="ds-input">
                            <input id="ds-budget" className="input num" inputMode="decimal" defaultValue="2.00" />
                            <span className="unit">USDG</span>
                          </div>
                        </div>
                      </div>
                      <p className="ds-cell-k">Field</p>
                      <p className="ds-cell-d">Label on top, unit inside, green ring on focus.</p>
                    </div>
                    <div className="ds-cell">
                      <div className="ds-cell-art">
                        <span className="chip chip-pink">
                          <span className="dot" aria-hidden="true" />
                          Winner
                        </span>
                        <span className="chip chip-success">Refunded</span>
                      </div>
                      <p className="ds-cell-k">Chips</p>
                      <p className="ds-cell-d">A dot and a word. Never colour alone.</p>
                    </div>
                    <div className="ds-cell">
                      <div className="ds-cell-art ds-cell-head">
                        <span className="ds-tick" aria-hidden="true" />
                        <p>
                          Providers <span className="dim">bid for it.</span>
                        </p>
                      </div>
                      <p className="ds-cell-k">Section opener</p>
                      <p className="ds-cell-d">Green tick on the rail, heading in two tones.</p>
                    </div>
                    <div className="ds-cell">
                      <div className="ds-cell-art">
                        <a href="#components" className="lp-more">
                          See the auction <span aria-hidden="true">›</span>
                        </a>
                      </div>
                      <p className="ds-cell-k">Quiet link</p>
                      <p className="ds-cell-d">Green text and a chevron. For &ldquo;more&rdquo;, not for actions.</p>
                    </div>
                  </div>
                </Sec>
              ),
            },
          ]}
        />
      </main>

      <footer className="lp-foot">
        <div className="lp-foot-brand">
          <Lockup size={22} />
          <p>Prototype built from the whitepaper v1.0. The logo is not final.</p>
        </div>
        <nav aria-label="Footer" className="lp-foot-links">
          <Link href="/">Home</Link>
          <Link href="/#auction">The auction</Link>
          <Link href="/#faq">FAQ</Link>
          <Link href="/app">Open the app</Link>
          <Link href="/design-system" aria-current="page">
            Design system
          </Link>
        </nav>
      </footer>
    </>
  );
}
