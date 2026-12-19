import "./link-preview.css";
import type { Metadata } from "next";
import { MarkIcon } from "@/components/Logo";

// The picture a shared link shows, 1200 × 630. Type only, no render: the
// headline and colours of the dark X banner "Set your budget. Make GPUs
// compete.", the three example bids as a short ranked list on the right, and a
// low green dawn glow behind them. Logo 2, as in all six banners.
// `npm run og` saves it as app/opengraph-image.png. Not linked from anywhere.
export const metadata: Metadata = {
  title: "Link preview · Dawnbid",
  robots: { index: false, follow: false },
};

const BIDS = [
  { price: "1.890", note: "Higher bid" },
  { price: "1.575", note: "Winner", tone: "is-win" },
  { price: "1.260", note: "Too late", tone: "is-late" },
];

// No margin, no scrollbars, no Next.js dev badge in the shot.
const SHOT_CSS = "html,body{margin:0;overflow:hidden;background:#131313}nextjs-portal{display:none!important}";

export default function LinkPreview() {
  return (
    <main
      className="lpv"
      role="img"
      aria-label="Dawnbid link preview: Set your budget. Make GPUs compete. Get the lowest bid that meets your deadline. Example bids: 1.890 USDG higher bid, 1.575 USDG winner, 1.260 USDG too late."
    >
      <style>{SHOT_CSS}</style>
      <span className="lpv-glow" aria-hidden="true" />

      <div className="lpv-brand">
        <span className="lpv-lockup">
          <MarkIcon logo="fold" size={30} />
          <span>Dawnbid</span>
        </span>
        <span className="lpv-tag">Example auction</span>
      </div>

      <div className="lpv-copy">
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

      <ol className="lpv-bids">
        {BIDS.map((b) => (
          <li key={b.price} className={b.tone}>
            <span className="lpv-price">
              {b.price}
              <small>USDG</small>
            </span>
            <span className="lpv-note">{b.note}</span>
          </li>
        ))}
      </ol>
    </main>
  );
}
