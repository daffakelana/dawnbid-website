// The job as three plates: your batch on top, escrow in the middle, providers underneath.
// Drawn in isometric SVG so the joins stay visible even with motion off.

const C = 0.8660254; // cos 30
const S = 0.5; // sin 30
const SIZE = 220; // plate edge in plate units
const T = 16; // plate thickness
const W = SIZE * C; // half the diamond width
const FACE = `matrix(${C} ${S} ${-C} ${S} 0 0)`; // plate units -> screen

// Mark paths from the logo, scaled onto the escrow plate.
export const MARK =
  "M109.929 1.25879C112.155 0.561448 114.273 1.18956 115.152 3.34961C118.821 12.3641 125.818 37.3142 127.833 41.4844C130.913 47.8529 137.914 52.6377 141.608 43.1777C146.157 31.5284 149.421 19.0905 153.532 7.04004C154.894 3.04565 159.212 0.949492 163.236 2.22363C171.828 4.94456 180.392 7.7531 188.927 10.6484C193.069 12.0535 195.286 16.5401 193.871 20.6787C190.322 31.0561 186.621 41.4717 183.719 51.9785C182.775 55.3997 181.9 60.4312 183.985 63.5713C184.786 64.7777 185.85 65.5836 187.316 65.7617C191.99 66.3297 213.033 50.3802 224.214 41.9805C227.482 39.5259 231.989 40.0769 234.47 43.3242C239.436 49.8219 246.302 59.3766 250.971 66.1084C253.267 69.4187 252.626 73.8995 249.424 76.3447C242.931 81.3039 235.975 85.8949 229.423 90.6318C226.013 93.0968 222.12 95.5297 219.182 98.5449C217.471 100.3 215.687 102.682 215.324 105.163C215.109 106.628 215.342 107.981 216.376 109.096C219.573 112.54 246.283 112.018 260.315 111.672C264.542 111.568 268.035 114.801 268.138 119.028C268.348 127.632 268.191 137.507 268.087 146.278C268.035 150.687 264.452 154.251 260.043 154.25L204.011 154.238L194.999 154.239C194.999 154.16 195 154.08 195 154C195 120.311 167.69 93.0003 134 93C100.311 93 73.0005 120.311 73.0005 154C73.0005 154.088 73.0011 154.175 73.0015 154.263L8.42432 154.275C4.02416 154.276 0.447538 150.723 0.436035 146.323C0.412505 137.322 0.440679 128.322 0.519043 119.321C0.55682 114.983 4.05907 111.474 8.39795 111.477C20.3251 111.484 32.3472 111.781 44.229 111.518C47.3263 111.449 50.768 111.209 53.2407 109.373C53.9907 108.816 54.5254 107.994 54.6763 107.072C55.8919 99.6411 42.7094 92.0547 37.7437 88.4814C32.2662 84.5749 26.8086 80.64 21.3716 76.6777C17.822 74.0908 17.0407 69.1203 19.5903 65.5439C24.7411 58.3197 30.147 50.6744 35.4526 43.6562C38.02 40.2603 42.8193 39.5889 46.2622 42.0928C54.7086 48.2362 63.1014 54.5136 71.5991 60.5557C75.0207 62.9883 79.0049 65.6135 83.2876 65.5107C84.2577 65.4874 85.257 65.2108 85.9458 64.5273C86.1533 64.3215 86.343 64.0729 86.5405 63.7344C89.6302 58.4408 80.845 33.4851 76.0894 20.2256C74.7004 16.3527 76.5443 12.1541 80.4194 10.7715C89.1741 7.64789 101.782 3.81249 109.929 1.25879Z";
export const BAND = "M66.9 192.2A117 117 0 0 1 201.1 192.2L183.9 216.7A87 87 0 0 0 84.1 216.7Z";

const ROWS = [150, 118, 162, 96, 140, 124];
const CHIPS = Array.from({ length: 16 }, (_, i) => i);

type Layer = { key: string; name: string; note: string };

export const LAYERS: Layer[] = [
  { key: "batch", name: "Your batch", note: "JSONL, up to 10,000 rows" },
  { key: "escrow", name: "Escrow", note: "Budget locked in USDG" },
  { key: "providers", name: "GPU providers", note: "Sealed bids, lowest wins" },
];

function Plate({ layer, labels }: { layer: Layer; labels: boolean }) {
  const top = `M0 0L${W} ${SIZE * S}L0 ${SIZE}L${-W} ${SIZE * S}Z`;
  const left = `M${-W} ${SIZE * S}L0 ${SIZE}L0 ${SIZE + T}L${-W} ${SIZE * S + T}Z`;
  const right = `M0 ${SIZE}L${W} ${SIZE * S}L${W} ${SIZE * S + T}L0 ${SIZE + T}Z`;
  return (
    <g className={`st-plate st-${layer.key}`}>
      <path d={left} className="st-left" />
      <path d={right} className="st-right" />
      <path d={top} className="st-top" />
      <g transform={FACE}>
        {layer.key === "batch" &&
          ROWS.map((len, i) => (
            <g key={i}>
              <circle cx={38} cy={44.5 + i * 24} r={4.5} className={i === 0 ? "st-ink-on" : "st-ink"} />
              <rect x={50} y={40 + i * 24} width={len - 16} height={9} rx={4.5} className="st-ink" />
            </g>
          ))}
        {layer.key === "escrow" && (
          <g transform="translate(78 96) scale(0.46)">
            <path d={MARK} className="st-mark" />
            <path d={BAND} className="st-mark st-band" />
          </g>
        )}
        {layer.key === "providers" &&
          CHIPS.map((i) => (
            <rect
              key={i}
              x={34 + (i % 4) * 40}
              y={34 + Math.floor(i / 4) * 40}
              width={30}
              height={30}
              rx={5}
              className={i === 9 ? "st-chip st-chip-on" : "st-chip"}
            />
          ))}
      </g>
      {labels && (
        <g className="st-label">
          <path d={`M${W + 10} ${SIZE * S + T / 2}H${W + 62}`} className="st-leader" />
          <text x={W + 72} y={SIZE * S + T / 2 - 3} className="st-name">
            {layer.name}
          </text>
          <text x={W + 72} y={SIZE * S + T / 2 + 17} className="st-note">
            {layer.note}
          </text>
        </g>
      )}
    </g>
  );
}

/** `labels` draws leader lines and names beside each plate. */
export function Stack({ labels = true, className = "" }: { labels?: boolean; className?: string }) {
  const vbLeft = -W - 10;
  const vbWidth = labels ? W * 2 + 20 + 250 : W * 2 + 20;
  return (
    <svg
      viewBox={`${vbLeft} -175 ${vbWidth} 650`}
      className={`st ${className}`}
      role="img"
      aria-label="Three plates stacked: your batch on top, escrow in the middle, GPU providers underneath."
    >
      <ellipse cx="0" cy={SIZE + T + 200} rx={W * 0.9} ry={26} className="st-shadow" />
      {[...LAYERS].reverse().map((layer, i) => (
        <g key={layer.key} className={`st-layer st-layer-${2 - i}`}>
          <Plate layer={layer} labels={labels} />
        </g>
      ))}
    </svg>
  );
}
