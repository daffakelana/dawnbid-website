"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { MODELS, WINDOW_FACTOR } from "@/lib/models";
import { Reveal } from "./Reveal";
import { Odometer } from "./Odometer";

// The market's example rates as one chart: pick a deadline, every model's
// output rate redraws. Longer deadlines let providers fill idle hours, so the
// bars shrink; the axis stays put so the drop is visible. Rows keep one order
// (cheapest at 6 h first) so nothing jumps when the deadline changes. Kept to
// numbers, logos and bars: the green bar is the cheapest, an empty track means
// no route at that deadline. Screen readers get the same facts in words.

const TABS = [1, 6, 24, 72] as const;
type Tab = (typeof TABS)[number];

const AXIS = 2.5; // USDG per 1M output tokens, the top of the scale
const TICKS = [0, 0.5, 1, 1.5, 2, 2.5];

// The logo is the model's maker, not the host.
const LOGO: Record<string, string> = { Meta: "meta", Alibaba: "qwen", Mistral: "mistral", Google: "gemma" };

const ROWS = [...MODELS].sort((a, b) => a.rateOut - b.rateOut);

function rate(m: (typeof MODELS)[number], w: Tab) {
  return m.windows.includes(w) ? (m.rateOut * WINDOW_FACTOR[w]) / 1_000_000 : null;
}

// The market lists every model as "... Instruct"; the chart drops the suffix.
function shortName(name: string) {
  return name.replace(/ Instruct$/, "");
}

// How much less than the same model at a 1 hour deadline.
function cut(w: Tab) {
  return Math.round((1 - WINDOW_FACTOR[w] / WINDOW_FACTOR[1]) * 100);
}

function tabLabel(w: Tab) {
  return (
    <>
      {w} h{w > 1 && <small className="rt-tab-cut">−{cut(w)}%</small>}
    </>
  );
}

export function RateChart() {
  const [w, setW] = useState<Tab>(6);
  // After the first change the bars follow each other more closely than on
  // the first view (see .rt.is-touched).
  const [touched, setTouched] = useState(false);
  const rates = ROWS.map((m) => rate(m, w));
  const low = Math.min(...rates.filter((r): r is number => r !== null));
  const cheapest = ROWS[rates.indexOf(low)];

  return (
    <Reveal className={`rt${touched ? " is-touched" : ""}`} threshold={0.2}>
      <div className="rt-top">
        <fieldset className="au-pick rt-pick">
          <legend className="sr-only">Deadline</legend>
          <div className="au-seg rc-seg rt-seg" style={{ "--n": TABS.indexOf(w), "--c": TABS.length } as CSSProperties}>
            {TABS.map((h) => (
              <label key={h} className="au-opt">
                <input type="radio" name="rt-window" value={h} checked={w === h} onChange={() => {
                    setW(h);
                    setTouched(true);
                  }} />
                <span>{tabLabel(h)}</span>
              </label>
            ))}
            <div className="rc-seg-on" aria-hidden="true">
              {TABS.map((h) => (
                <span key={h}>{tabLabel(h)}</span>
              ))}
            </div>
          </div>
        </fieldset>

        <Link href="/app" className="lp-more rt-more">
          Open the market <span aria-hidden="true">›</span>
        </Link>
      </div>

      <p className="sr-only" aria-live="polite">
        {`${w} hour deadline: cheapest is ${cheapest.name} at ${low.toFixed(2)} USDG per 1M output tokens${w > 1 ? `, ${cut(w)}% less than at 1 hour` : ""}.`}
      </p>

      <ol className="rt-rows" aria-label={`Output rate per model for a ${w} hour deadline, USDG per 1M output tokens`}>
        {ROWS.map((m, i) => {
          const r = rates[i];
          const kind = r === null ? "off" : r === low ? "best" : "on";
          return (
            <li key={m.id} className={`rt-row is-${kind}`} style={{ "--i": i, "--v": r === null ? 0 : r / AXIS } as CSSProperties}>
              <span className="rt-logo" aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/models/${LOGO[m.family]}.svg`} alt="" width={20} height={20} />
              </span>
              <span className="rt-name">{shortName(m.name)}</span>
              <span className="rt-track" aria-hidden="true">
                <span className="rt-bar" />
              </span>
              <span className="rt-val rt-slot-box">
                {r === null ? (
                  <span key={`off-${w}`} className="rt-slot rt-none">
                    <span aria-hidden="true">–</span>
                    <span className="sr-only">No {w} hour route</span>
                  </span>
                ) : (
                  <span key="on" className="rt-slot num">
                    <Odometer value={r.toFixed(2)} roll />
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="rt-axis" aria-hidden="true">
        <span className="rt-unit">USDG / 1M output tokens</span>
        <div className="rt-axis-in">
          {TICKS.map((t) => (
            <span key={t} style={{ "--t": t / AXIS } as CSSProperties}>
              {t === 0 ? "0" : t.toFixed(1)}
            </span>
          ))}
        </div>
      </div>
    </Reveal>
  );
}
