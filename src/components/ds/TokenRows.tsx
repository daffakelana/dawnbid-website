"use client";

import { useEffect, useRef, useState } from "react";
import { CopyValue } from "./CopyValue";

export type Token = {
  /** CSS custom property, e.g. "--bg". */
  name: string;
  use: string;
  /** For text colours: the ground it sits on. Shows an "Aa" sample and the contrast ratio. */
  on?: string;
};

type Values = Record<string, { light: string; dark: string }>;
type RGBA = [number, number, number, number];

// Values are read from the live stylesheet, so this table cannot drift from it.
function parse(c: string): RGBA | null {
  const s = c.trim().toLowerCase();
  const hex = s.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hex) {
    const h = hex[1].length <= 4 ? [...hex[1]].map((x) => x + x).join("") : hex[1];
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), a];
  }
  const fn = s.match(/^rgba?\(([^)]+)\)$/);
  if (fn) {
    const p = fn[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    if (p.length >= 3 && p.every((n) => !Number.isNaN(n))) return [p[0], p[1], p[2], p[3] ?? 1];
  }
  return null;
}

/** A see-through colour (rgba or 8-digit hex) reads as "#2effff 11%". */
function pretty(v: string): string {
  const p = parse(v);
  if (!p || p[3] === 1) return v;
  const hex = "#" + p.slice(0, 3).map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
  return `${hex} ${Math.round(p[3] * 100)}%`;
}

function over(fg: RGBA, bg: RGBA): RGBA {
  const a = fg[3];
  return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
}

function lum([r, g, b]: RGBA) {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function ratio(fg: string, bg: string, page: string): number | null {
  const p = parse(page);
  let b = parse(bg);
  let f = parse(fg);
  if (!p || !b || !f) return null;
  if (b[3] < 1) b = over(b, p);
  if (f[3] < 1) f = over(f, b);
  const [hi, lo] = [lum(f), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function Ratio({ r }: { r: number | null }) {
  if (r == null) return null;
  const pass = r >= 4.5;
  return (
    <span className={`ds-ratio mono${pass ? "" : " is-low"}`} title={pass ? "Passes WCAG AA for text" : "Below 4.5:1, large text and marks only"}>
      {r.toFixed(1)}:1
    </span>
  );
}

function Cell({ t, theme, values }: { t: Token; theme: "light" | "dark"; values: Values }) {
  const v = values[t.name]?.[theme] ?? "";
  const r = t.on && values[t.on] ? ratio(v, values[t.on][theme], values["--bg"]?.[theme] ?? "") : null;
  return (
    <div className="ds-tv">
      <span className="ds-sw ds-t" data-theme={theme} aria-hidden="true">
        {t.on ? (
          <span className="ds-sw-aa" style={{ color: `var(${t.name})`, background: `var(${t.on})` }}>
            Aa
          </span>
        ) : (
          <span className="ds-sw-fill" style={{ background: `var(${t.name})` }} />
        )}
      </span>
      <CopyValue value={v} shown={pretty(v)} label={`${t.name}, ${theme}`} />
      <Ratio r={r} />
    </div>
  );
}

export function TokenRows({ tokens, caption }: { tokens: Token[]; caption: string }) {
  const light = useRef<HTMLDivElement>(null);
  const dark = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<Values>({});

  useEffect(() => {
    if (!light.current || !dark.current) return;
    const ls = getComputedStyle(light.current);
    const ds = getComputedStyle(dark.current);
    const names = new Set(["--bg", ...tokens.map((t) => t.name), ...tokens.flatMap((t) => (t.on ? [t.on] : []))]);
    const next: Values = {};
    names.forEach((n) => {
      next[n] = { light: ls.getPropertyValue(n).trim(), dark: ds.getPropertyValue(n).trim() };
    });
    setValues(next);
  }, [tokens]);

  return (
    <>
      <div ref={light} data-theme="light" hidden />
      <div ref={dark} data-theme="dark" hidden />
      <table className="ds-tokens">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Token</th>
            <th scope="col">Light</th>
            <th scope="col">Dark</th>
            <th scope="col">Used for</th>
          </tr>
        </thead>
        <tbody>
          {tokens.map((t) => (
            <tr key={t.name}>
              <th scope="row">
                <code>{t.name}</code>
              </th>
              <td data-k="Light">
                <Cell t={t} theme="light" values={values} />
              </td>
              <td data-k="Dark">
                <Cell t={t} theme="dark" values={values} />
              </td>
              <td className="ds-use">{t.use}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
