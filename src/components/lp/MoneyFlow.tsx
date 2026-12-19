import type { CSSProperties } from "react";
import { Reveal } from "./Reveal";
import { Chips, IsoSlab, Mark, Wallet, isoPoints } from "./Iso";

// Where the 2 USDG in the worked example ends up. Money moves into escrow
// first, then out to three places at once: cause, then effect. Replays each
// time the diagram comes back into view; two runs, then it rests.
const WALLET = { x: 120, y: 190, size: 110 };
const ESCROW = { x: 470, y: 190, size: 130 };
const OUT_X = 730;
const OUT_SIZE = 76;

const OUTS = [
  { key: "prov", label: "Provider B", amount: "1.100000", note: "Tokens it ran", y: 82 },
  { key: "fee", label: "Protocol fee", amount: "0.055000", note: "5% of usage", y: 202 },
  { key: "back", label: "Back to you", amount: "0.845000", note: "Unused budget", y: 322 },
] as const;

const inPath = (() => {
  const a = isoPoints(WALLET.x, WALLET.y, WALLET.size).right;
  const b = isoPoints(ESCROW.x, ESCROW.y, ESCROW.size).left;
  return `M${a[0] + 6} ${a[1]} L${b[0] - 6} ${b[1]}`;
})();

function outPath(y: number) {
  const a = isoPoints(ESCROW.x, ESCROW.y, ESCROW.size).right;
  const b = isoPoints(OUT_X, y, OUT_SIZE).left;
  const sx = a[0] + 6;
  const ex = b[0] - 8;
  return `M${sx} ${a[1]} C ${sx + 70} ${a[1]}, ${ex - 70} ${y}, ${ex} ${y}`;
}

const dot = (d: string, delay: number): CSSProperties =>
  ({ offsetPath: `path("${d}")`, animationDelay: `${delay}s` }) as CSSProperties;

export function MoneyFlow() {
  return (
    <Reveal className="ill mf" threshold={0.35} replay>
      <svg
        viewBox="0 0 960 400"
        role="img"
        aria-label="2.000000 USDG goes from your wallet into escrow. 1.100000 goes to Provider B, 0.055000 is the protocol fee, and 0.845000 comes back to you."
      >
        <path d={inPath} className="mf-wire" />
        <path d={inPath} pathLength={1} className="mf-trace" />
        {[0, 0.25, 0.5].map((d) => (
          <circle key={d} r={3.5} className="mf-dot mf-dot-in" style={dot(inPath, 0.2 + d)} />
        ))}

        {OUTS.map((o) => {
          const d = outPath(o.y);
          return (
            <g key={o.key} className={`mf-out mf-out-${o.key}`}>
              <path d={d} className="mf-wire" />
              <path d={d} pathLength={1} className="mf-trace" />
              {[0, 0.3].map((k) => (
                <circle key={k} r={3.5} className="mf-dot" style={dot(d, 1.3 + k)} />
              ))}
            </g>
          );
        })}

        <IsoSlab {...WALLET} thick={14} tone={0}>
          <Wallet size={WALLET.size} />
        </IsoSlab>
        <text x={WALLET.x} y={300} textAnchor="middle" className="mf-k">
          Your budget
        </text>
        <text x={WALLET.x} y={322} textAnchor="middle" className="mf-v">
          2.000000 USDG
        </text>

        <IsoSlab {...ESCROW} thick={20} tone={1}>
          <Mark size={ESCROW.size} />
        </IsoSlab>
        <text x={ESCROW.x} y={312} textAnchor="middle" className="mf-k">
          Escrow
        </text>
        <text x={ESCROW.x} y={332} textAnchor="middle" className="mf-note">
          locked until usage is final
        </text>

        {OUTS.map((o) => (
          <g key={o.key} className={`mf-end mf-end-${o.key}`}>
            <IsoSlab x={OUT_X} y={o.y} size={OUT_SIZE} thick={10} tone={2}>
              {o.key === "prov" && <Chips size={OUT_SIZE} lit={4} />}
              {o.key === "fee" && <Mark size={OUT_SIZE} />}
              {o.key === "back" && <Wallet size={OUT_SIZE} tone="green" />}
            </IsoSlab>
            <text x={OUT_X + 82} y={o.y - 8} className="mf-k">
              {o.label}
            </text>
            <text x={OUT_X + 82} y={o.y + 14} className="mf-v">
              {o.amount}
            </text>
            <text x={OUT_X + 82} y={o.y + 32} className="mf-note">
              {o.note}
            </text>
          </g>
        ))}
      </svg>

      {/* Phones: the same flow, top to bottom, as real text. */}
      <ol className="mf-list">
        <li className="mf-li-in">
          <span>Your budget</span>
          <b className="num">2.000000</b>
        </li>
        <li className="mf-li-escrow">
          <span>Escrow</span>
          <b>locked</b>
        </li>
        {OUTS.map((o) => (
          <li key={o.key} className={`mf-li-out mf-li-${o.key}`}>
            <span>
              {o.label}
              <small>{o.note}</small>
            </span>
            <b className="num">{o.amount}</b>
          </li>
        ))}
      </ol>
    </Reveal>
  );
}
