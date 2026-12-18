"use client";

import { useState } from "react";
import {
  EXAMPLE_BUDGET,
  EXAMPLE_INPUT_TOKENS,
  EXAMPLE_OUTPUT_TOKENS,
  EXAMPLE_RATE_IN,
  EXAMPLE_RATE_OUT,
  formatTokens,
  formatUsdg,
  parseTokens,
  protocolFee,
  providerCredit,
} from "@/lib/dawnbid";

const WIN_BILL = BigInt(1_575_000); // Provider B's winning max bill in the worked example

function share(part: bigint, whole: bigint) {
  return Number((part * BigInt(10_000)) / whole) / 100;
}

export function EscrowCalculator() {
  const [inRaw, setInRaw] = useState(formatTokens(EXAMPLE_INPUT_TOKENS));
  const [outRaw, setOutRaw] = useState(formatTokens(EXAMPLE_OUTPUT_TOKENS));

  const input = parseTokens(inRaw);
  const output = parseTokens(outRaw);
  const inErr = input === null ? "Enter a whole number of tokens." : null;
  const outErr = output === null ? "Enter a whole number of tokens." : null;

  const valid = input !== null && output !== null;
  const credit = valid ? providerCredit(input, output, EXAMPLE_RATE_IN, EXAMPLE_RATE_OUT) : BigInt(0);
  const fee = protocolFee(credit);
  const charge = credit + fee;
  const over = valid && charge > WIN_BILL;
  const releasedAtAward = EXAMPLE_BUDGET - WIN_BILL;
  const releasedAtSettle = WIN_BILL - charge;
  const returned = releasedAtAward + releasedAtSettle;

  function reset() {
    setInRaw(formatTokens(EXAMPLE_INPUT_TOKENS));
    setOutRaw(formatTokens(EXAMPLE_OUTPUT_TOKENS));
  }

  return (
    <div className="card escrow-card">
      <div className="card-head">
        <span>Example settlement, Provider B at 0.50 / 1.00 USDG per 1M tokens</span>
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Reset
        </button>
      </div>
      <div className="card-body escrow-body">
        <div className="escrow-inputs">
          <div className="field">
            <label htmlFor="tok-in">Input tokens counted</label>
            <input
              id="tok-in"
              className="input"
              inputMode="numeric"
              value={inRaw}
              aria-invalid={!!inErr}
              aria-describedby={inErr ? "tok-in-err" : undefined}
              onChange={(e) => setInRaw(e.target.value)}
            />
            {inErr && (
              <p id="tok-in-err" className="field-error" role="alert">
                {inErr}
              </p>
            )}
          </div>
          <div className="field">
            <label htmlFor="tok-out">Output tokens counted</label>
            <input
              id="tok-out"
              className="input"
              inputMode="numeric"
              value={outRaw}
              aria-invalid={!!outErr}
              aria-describedby={outErr ? "tok-out-err" : undefined}
              onChange={(e) => setOutRaw(e.target.value)}
            />
            {outErr && (
              <p id="tok-out-err" className="field-error" role="alert">
                {outErr}
              </p>
            )}
          </div>
        </div>

        {valid && over && (
          <div className="notice notice-danger" role="alert">
            This usage would cost {formatUsdg(charge)} USDG, more than the{" "}
            {formatUsdg(WIN_BILL)} USDG the provider bid. A provider can never bill above its
            winning offer, so the extra work is theirs to absorb.
          </div>
        )}

        {valid && !over && (
          <>
            <div className="big-number">
              <span className="num">{formatUsdg(charge)}</span>
              <span className="unit">USDG charged</span>
            </div>

            <div
              className="meter"
              role="img"
              aria-label={`Of the ${formatUsdg(EXAMPLE_BUDGET)} USDG budget: ${formatUsdg(credit)} to the provider, ${formatUsdg(fee)} protocol fee, ${formatUsdg(returned)} returned to you.`}
            >
              <span className="seg-provider" style={{ flexGrow: share(credit, EXAMPLE_BUDGET) }} />
              <span className="seg-fee" style={{ flexGrow: share(fee, EXAMPLE_BUDGET) }} />
              <span className="seg-returned" style={{ flexGrow: share(returned, EXAMPLE_BUDGET) }} />
            </div>

            <dl className="ledger num">
              <div>
                <dt>
                  <span className="legend-dot seg-provider" /> Provider credit
                </dt>
                <dd>{formatUsdg(credit)}</dd>
              </div>
              <div>
                <dt>
                  <span className="legend-dot seg-fee" /> DawnBid fee, 5%
                </dt>
                <dd>{formatUsdg(fee)}</dd>
              </div>
              <div>
                <dt>
                  <span className="legend-dot seg-returned" /> Returned to you
                </dt>
                <dd>{formatUsdg(returned)}</dd>
              </div>
              <div className="ledger-sub">
                <dt>at award (budget minus winning bill)</dt>
                <dd>{formatUsdg(releasedAtAward)}</dd>
              </div>
              <div className="ledger-sub">
                <dt>at settlement (winning bill minus charge)</dt>
                <dd>{formatUsdg(releasedAtSettle)}</dd>
              </div>
              <div className="ledger-total">
                <dt>Budget locked</dt>
                <dd>{formatUsdg(EXAMPLE_BUDGET)}</dd>
              </div>
            </dl>

            <p className="formula mono">
              credit = floor(({input!.toString()} × 500000 + {output!.toString()} × 1000000) ÷
              1000000) = {credit.toString()} micro-USDG
            </p>
          </>
        )}
      </div>
    </div>
  );
}
