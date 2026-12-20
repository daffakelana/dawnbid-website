import type { CSSProperties } from "react";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * A price whose digits roll like a counter. Each digit is a 0-9 strip moved
 * with transform only, so a new value retargets mid-roll (a CSS transition,
 * not keyframes). Screen readers get the plain value.
 *
 * - `from`: earlier values in the same format, played once on load before
 *   settling on `value` (the hero chip: the price falling as bids arrive).
 * - `roll`: inside a Reveal, every digit waits at 0 and rolls up once the
 *   block is seen. `--odo-at` on an ancestor sets when.
 *
 * Styles: "Odometer" block in landing.css.
 */
export function Odometer({
  value,
  from = [],
  roll = false,
  className = "",
}: {
  value: string;
  from?: string[];
  roll?: boolean;
  className?: string;
}) {
  const chars = [...value];
  const digitIndex = chars.map((_, i) => chars.slice(0, i).filter((c) => /\d/.test(c)).length);
  const cls = ["odo", from.length ? "odo-seq" : "", roll ? "odo-roll" : "", className].filter(Boolean).join(" ");

  return (
    <span className={cls}>
      <span className="odo-vis" aria-hidden="true">
        {chars.map((ch, i) => {
          if (!/\d/.test(ch)) {
            return (
              <span key={i} className="odo-x">
                {ch}
              </span>
            );
          }
          const style: Record<string, number> = { "--d": Number(ch), "--k": digitIndex[i] };
          from.forEach((v, s) => {
            style[`--s${s}`] = Number(v[i]) || 0;
          });
          return (
            <span key={i} className="odo-c">
              <span className="odo-s" style={style as CSSProperties}>
                {DIGITS.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
