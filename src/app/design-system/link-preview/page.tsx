import "./link-preview.css";
import type { Metadata } from "next";
import { MarkIcon } from "@/components/Logo";

// The picture a shared link shows, 1200 × 630, built like the dark X banner
// "Set your budget. Make GPUs compete." (public/brand/banners/dark-compete):
// the same chips render, type and colours, and Logo 2, as in all six banners.
// `npm run og` saves it as app/opengraph-image.png. Not linked from anywhere.
export const metadata: Metadata = {
  title: "Link preview · Dawnbid",
  robots: { index: false, follow: false },
};

const BIDS = [
  { price: "1.890", note: "Higher bid" },
  { price: "1.575", note: "Winner", win: true },
  { price: "1.260", note: "Too late" },
];

// No margin, no scrollbars, no Next.js dev badge in the shot.
const SHOT_CSS = "html,body{margin:0;overflow:hidden;background:#131313}nextjs-portal{display:none!important}";

export default function LinkPreview() {
  return (
    <main
      className="lpv"
      role="img"
      aria-label="Dawnbid link preview: Set your budget. Make GPUs compete. Three stacked GPU chips with example bids: 1.890 USDG higher bid, 1.575 USDG winner, 1.260 USDG too late."
    >
      <style>{SHOT_CSS}</style>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="lpv-art" src="/brand/banners/art-chips-dark.webp" alt="" width={880} height={880} />

      <ul className="lpv-bids">
        {BIDS.map((b) => (
          <li key={b.price} className={b.win ? "is-win" : undefined}>
            <span className="lpv-lead" />
            <span>
              <span className="lpv-price">
                {b.price}
                <small>USDG</small>
              </span>
              <span className="lpv-note">{b.note}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="lpv-copy">
        <div className="lpv-brand">
          <span className="lpv-lockup">
            <MarkIcon logo="fold" size={27} />
            <span>Dawnbid</span>
          </span>
          <span className="lpv-tag">Example auction</span>
        </div>
        <p className="lpv-h">
          Set your budget.
          <br />
          <span>Make GPUs compete.</span>
        </p>
        <p className="lpv-sub">Get the lowest bid that meets your deadline.</p>
        <p className="lpv-cta">
          Try the auction demo <span>→</span>
        </p>
      </div>
    </main>
  );
}
