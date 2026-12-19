import type { CSSProperties } from "react";
import { Reveal } from "./Reveal";
import { Chips, IsoSlab, Mark, isoPoints } from "./Iso";

// The worked example as a small machine: three GPU racks send sealed bids to
// escrow, two drop out, and the batch's rows flow back to the winner.
// Sequence: bids travel in (0.2s) -> losers dim (1.5s) -> rows flow to B (1.8s).
const ESCROW = { x: 478, y: 172, size: 112 };
const RACK_X = 200;
const RACK_SIZE = 66;

const RACKS = [
  { key: "a", name: "Provider A", price: "1.89 USDG", why: "Higher price", y: 70 },
  { key: "b", name: "Provider B", price: "1.58 USDG", why: "Wins", y: 172, won: true },
  { key: "c", name: "Provider C", price: "1.26 USDG", why: "Too late", y: 274 },
];

function wire(y: number) {
  const a = isoPoints(RACK_X, y, RACK_SIZE).right;
  const b = isoPoints(ESCROW.x, ESCROW.y, ESCROW.size).left;
  return `M${a[0] + 6} ${a[1]} C ${a[0] + 50} ${a[1]}, ${b[0] - 50} ${b[1]}, ${b[0] - 6} ${b[1]}`;
}

// Same curve, travelled the other way, for rows going back to the winner.
function wireBack(y: number) {
  const a = isoPoints(RACK_X, y, RACK_SIZE).right;
  const b = isoPoints(ESCROW.x, ESCROW.y, ESCROW.size).left;
  return `M${b[0] - 6} ${b[1]} C ${b[0] - 50} ${b[1]}, ${a[0] + 50} ${a[1]}, ${a[0] + 6} ${a[1]}`;
}

const along = (d: string, delay: number): CSSProperties =>
  ({ offsetPath: `path("${d}")`, animationDelay: `${delay}s` }) as CSSProperties;

export function BidFlow() {
  return (
    <Reveal className="ill bf" threshold={0.4} replay>
      <div className="bf-copy">
        <h3 className="bf-title">How a provider wins a job</h3>
        <p className="bf-text">Bid a price and a finish time. The cheapest bid that meets the deadline gets the rows.</p>
      </div>
      <div className="bf-art">
        <svg viewBox="0 0 600 350" role="img" aria-label="Three providers bid. Provider B wins at 1.58 USDG. Provider A costs more and Provider C is too late.">
          {RACKS.map((r, i) => {
            const d = wire(r.y);
            return (
              <g key={r.key} className={`bf-lane ${r.won ? "bf-won" : "bf-lost"}`}>
                <path d={d} className="bf-wire" />
                {r.won && <path d={d} pathLength={1} className="bf-trace" />}
                <rect width={14} height={8} x={-7} y={-4} rx={2} className="bf-bid" style={along(d, 0.2 + i * 0.12)} />
                {r.won &&
                  [0, 0.22, 0.44, 0.66].map((k) => (
                    <circle key={k} r={3} className="bf-row" style={along(wireBack(r.y), 1.9 + k)} />
                  ))}
              </g>
            );
          })}

          {RACKS.map((r) => (
            <g key={r.key} className={`bf-rack ${r.won ? "bf-won" : "bf-lost"}`}>
              <IsoSlab x={RACK_X} y={r.y} size={RACK_SIZE} thick={10} tone={r.won ? 0 : 2}>
                <Chips size={RACK_SIZE} lit={r.won ? 4 : -1} />
              </IsoSlab>
              <text x={20} y={r.y - 6} className="bf-name">
                {r.name}
              </text>
              <text x={20} y={r.y + 14} className="bf-price">
                {r.price}
              </text>
              <text x={20} y={r.y + 31} className="bf-why">
                {r.why}
              </text>
            </g>
          ))}

          <IsoSlab {...ESCROW} thick={18} tone={1}>
            <Mark size={ESCROW.size} />
          </IsoSlab>
          <text x={ESCROW.x} y={ESCROW.y + 98} textAnchor="middle" className="bf-name">
            Your batch, in escrow
          </text>
          <text x={ESCROW.x} y={ESCROW.y + 117} textAnchor="middle" className="bf-why">
            6h deadline · 2.00 USDG budget
          </text>
        </svg>
      </div>
    </Reveal>
  );
}
