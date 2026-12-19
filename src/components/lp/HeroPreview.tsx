import { LogoMark } from "@/components/Logo";
import { MODELS, formatRate } from "@/lib/models";

// A still of the app's Market page for the opening: the real layout and the
// prototype's example rates, so the first thing people see is the product.
const ROWS = MODELS.slice(0, 4);

export function HeroPreview() {
  return (
    <div className="hp" aria-hidden="true">
      <div className="hp-side">
        <span className="hp-brand">
          <LogoMark size={18} className="hp-mark" />
          Dawnbid
        </span>
        <span className="hp-nav is-on">Market</span>
        <span className="hp-nav">New batch</span>
        <span className="hp-nav">Jobs</span>
        <span className="hp-nav">Wallet</span>
      </div>
      <div className="hp-main">
        <div className="hp-tabs">
          <span className="is-on">6 hours</span>
          <span>24 hours</span>
          <span>72 hours</span>
        </div>
        <p className="hp-kicker">Market</p>
        <p className="hp-title">Models and current rates</p>
        <p className="hp-sub">USDG per 1M tokens. Example data.</p>
        <div className="hp-table">
          <div className="hp-row hp-head">
            <span>Model</span>
            <span>Input</span>
            <span>Output</span>
            <span>Ready</span>
          </div>
          {ROWS.map((m) => (
            <div key={m.id} className="hp-row">
              <span className="hp-model">{m.name}</span>
              <span className="num">{formatRate(m.rateIn)}</span>
              <span className="num">{formatRate(m.rateOut)}</span>
              <span>{m.providersReady} providers</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
