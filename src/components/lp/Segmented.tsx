import type { CSSProperties, ReactNode } from "react";

/**
 * A row of choices as radio buttons. The chosen look is a copy of the labels
 * laid on top and clipped to one cell, so fill and text slide together
 * (.rc-seg in landing.css).
 */
export function Segmented<T extends number>({
  name,
  legend,
  options,
  value,
  onPick,
  label,
  disabled,
  hideLegend = false,
  className = "",
}: {
  name: string;
  legend: string;
  options: readonly T[];
  value: T;
  onPick: (v: T) => void;
  label: (v: T) => ReactNode;
  disabled?: (v: T) => boolean;
  hideLegend?: boolean;
  className?: string;
}) {
  return (
    <fieldset className={`au-pick rc-pick ${className}`}>
      <legend className={hideLegend ? "sr-only" : undefined}>{legend}</legend>
      <div className="au-seg rc-seg" style={{ "--n": options.indexOf(value), "--c": options.length } as CSSProperties}>
        {options.map((o) => (
          <label key={o} className="au-opt">
            <input type="radio" name={name} value={o} checked={value === o} disabled={disabled?.(o)} onChange={() => onPick(o)} />
            <span>{label(o)}</span>
          </label>
        ))}
        <div className="rc-seg-on" aria-hidden="true">
          {options.map((o) => (
            <span key={o}>{label(o)}</span>
          ))}
        </div>
      </div>
    </fieldset>
  );
}
