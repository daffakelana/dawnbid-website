"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AUCTION_SECONDS,
  AWARD_DEADLINE_SECONDS,
  EXAMPLE_BUDGET,
  EXAMPLE_OFFERS,
  EXAMPLE_WINDOW,
  PILOT_JOB_LIMIT,
  WINDOWS_H,
  formatClock,
  formatUsdg,
  judge,
  parseUsdg,
  rank,
  type WindowH,
} from "@/lib/dawnbid";
import { CheckIcon, ClockIcon, CrossIcon } from "./Icons";

const SPEED = 10; // the 120 s auction plays in 12 s

type Phase = "idle" | "open" | "closed";

function budgetError(raw: string): string | null {
  const v = parseUsdg(raw);
  if (v === null) return "Enter an amount in USDG, for example 2.000000.";
  if (v === BigInt(0)) return "The budget has to be more than 0 USDG.";
  if (v > PILOT_JOB_LIMIT) return "During the pilot a single job can hold at most 25 USDG.";
  return null;
}

function mmss(sec: number) {
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function AuctionDemo() {
  const [budgetRaw, setBudgetRaw] = useState(formatUsdg(EXAMPLE_BUDGET));
  const [windowH, setWindowH] = useState<WindowH>(EXAMPLE_WINDOW);
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0); // auction seconds
  const [touched, setTouched] = useState(false);
  const startedAt = useRef<number | null>(null);
  const segRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const error = budgetError(budgetRaw);
  const [budget, setBudget] = useState(EXAMPLE_BUDGET);
  useEffect(() => {
    const v = parseUsdg(budgetRaw);
    if (!budgetError(budgetRaw) && v !== null) setBudget(v);
  }, [budgetRaw]);

  useEffect(() => {
    if (phase !== "open") return;
    const id = window.setInterval(() => {
      if (startedAt.current === null) return;
      const s = ((performance.now() - startedAt.current) / 1000) * SPEED;
      if (s >= AUCTION_SECONDS) {
        setElapsed(AUCTION_SECONDS);
        setPhase("closed");
      } else {
        setElapsed(s);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [phase]);

  function start() {
    setTouched(true);
    if (error) return;
    startedAt.current = performance.now();
    setElapsed(0);
    setPhase("open");
  }

  function skip() {
    setElapsed(AUCTION_SECONDS);
    setPhase("closed");
  }

  function reset() {
    startedAt.current = null;
    setElapsed(0);
    setPhase("idle");
    setBudgetRaw(formatUsdg(EXAMPLE_BUDGET));
    setWindowH(EXAMPLE_WINDOW);
    setTouched(false);
  }

  function onSegKey(e: React.KeyboardEvent, i: number) {
    let next = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % WINDOWS_H.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp")
      next = (i - 1 + WINDOWS_H.length) % WINDOWS_H.length;
    else return;
    e.preventDefault();
    setWindowH(WINDOWS_H[next]);
    segRefs.current[next]?.focus();
  }

  const arrived = useMemo(
    () => EXAMPLE_OFFERS.filter((o) => phase !== "idle" && o.arrivesAtSec <= elapsed),
    [phase, elapsed],
  );
  const ranked = rank(arrived, budget, windowH);
  const leader = ranked[0];
  const winner = phase === "closed" ? leader : undefined;
  const released = winner ? budget - winner.maxBill : BigInt(0);

  let status: string;
  if (phase === "idle") status = "Ready. Bids open when you fund the auction.";
  else if (phase === "open")
    status = leader
      ? `Bids open. ${leader.provider} leads at ${formatUsdg(leader.maxBill)} USDG.`
      : `Bids open. ${arrived.length} offer${arrived.length === 1 ? "" : "s"} received, none eligible yet.`;
  else if (winner) status = `Bids closed. ${winner.provider} wins at ${formatUsdg(winner.maxBill)} USDG.`;
  else status = "Bids closed with no eligible offer.";

  const progress = Math.min(1, elapsed / AUCTION_SECONDS);
  const deadlineMin = windowH * 60;

  return (
    <div className="demo card">
      <div className="demo-controls">
        <div className="field">
          <label htmlFor="budget">Budget</label>
          <div className="input-unit">
            <input
              id="budget"
              className="input mono-num"
              inputMode="decimal"
              value={budgetRaw}
              aria-invalid={touched && !!error}
              aria-describedby="budget-help budget-error"
              onChange={(e) => {
                setBudgetRaw(e.target.value);
                setTouched(true);
              }}
            />
            <span className="unit-tag">USDG</span>
          </div>
          <p id="budget-help" className="help">
            The most you are willing to pay. It is locked in escrow when the auction opens.
          </p>
          {touched && error && (
            <p id="budget-error" className="field-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="field">
          <span id="window-label" className="field-label">
            Delivery window
          </span>
          <div className="seg" role="radiogroup" aria-labelledby="window-label">
            {WINDOWS_H.map((w, i) => (
              <button
                key={w}
                ref={(el) => {
                  segRefs.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={windowH === w}
                tabIndex={windowH === w ? 0 : -1}
                onClick={() => setWindowH(w)}
                onKeyDown={(e) => onSegKey(e, i)}
              >
                {w}h
              </button>
            ))}
          </div>
          <p className="help">
            Deadline D is T + {windowH}h. Offers that would finish later are rejected.
          </p>
        </div>

        <div className="demo-buttons">
          {phase === "idle" && (
            <button type="button" className="btn btn-primary" onClick={start}>
              Fund example auction
            </button>
          )}
          {phase === "open" && (
            <button type="button" className="btn btn-secondary" onClick={skip}>
              Close bids now
            </button>
          )}
          {phase !== "idle" && (
            <button type="button" className="btn btn-ghost" onClick={reset}>
              Reset example
            </button>
          )}
        </div>
      </div>

      <div className="demo-board">
        <div className="clock">
          <div className="clock-top">
            <span className="muted">Auction clock</span>
            <span className="num clock-time">
              {phase === "closed" ? "Closed" : `Closes in ${mmss(AUCTION_SECONDS - elapsed)}`}
            </span>
          </div>
          <div
            className="horizon"
            role="progressbar"
            aria-label="Time until bids close"
            aria-valuemin={0}
            aria-valuemax={AUCTION_SECONDS}
            aria-valuenow={Math.round(elapsed)}
          >
            <span className="horizon-past" style={{ width: `${progress * 100}%` }} />
            {EXAMPLE_OFFERS.map((o) => (
              <span
                key={o.id}
                className={`tick ${phase !== "idle" && o.arrivesAtSec <= elapsed ? "tick-in" : ""}`}
                style={{ left: `${(o.arrivesAtSec / AUCTION_SECONDS) * 100}%` }}
                aria-hidden="true"
              />
            ))}
            <span className="sun" style={{ left: `${progress * 100}%` }} aria-hidden="true" />
          </div>
          <div className="horizon-labels num">
            <span>T, funded</span>
            <span>T + 02:00, bids close</span>
          </div>
        </div>

        <p className="sr-only" aria-live="polite">
          {status}
        </p>

        <div className="table-wrap offers">
          <table className="table">
            <caption className="sr-only">Offers received in the example auction</caption>
            <thead>
              <tr>
                <th scope="col">Offer</th>
                <th scope="col" className="r">
                  Max bill
                </th>
                <th scope="col" className="r">
                  Finishes at
                </th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {arrived.length === 0 && (
                <tr>
                  <td colSpan={4} className="empty-row">
                    {phase === "idle"
                      ? "No offers yet. Fund the example auction and three providers will bid over the next two minutes (shown 10 times faster)."
                      : "Waiting for the first offer."}
                  </td>
                </tr>
              )}
              {arrived.map((o) => {
                const v = judge(o, budget, windowH);
                const isLead = leader?.id === o.id;
                return (
                  <tr key={o.id} className={isLead ? "row-lead" : undefined}>
                    <td>{o.provider}</td>
                    <td className="r">
                      {formatUsdg(o.maxBill)}
                      <span className="unit">USDG</span>
                    </td>
                    <td className="r">T + {formatClock(o.deliveryMin)}</td>
                    <td>
                      {v === "eligible" && isLead && (
                        <span className="chip chip-success">
                          <CheckIcon /> {phase === "closed" ? "Winner" : "Leading"}
                        </span>
                      )}
                      {v === "eligible" && !isLead && (
                        <span className="chip chip-neutral">
                          <ClockIcon /> Outbid
                        </span>
                      )}
                      {v === "over-budget" && (
                        <span className="chip chip-danger">
                          <CrossIcon /> Over budget
                        </span>
                      )}
                      {v === "too-late" && (
                        <span className="chip chip-danger">
                          <CrossIcon /> Misses deadline
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {phase === "closed" && winner && (
          <div className="result">
            <p className="result-line">
              {winner.provider} wins. You owe at most{" "}
              <span className="num">{formatUsdg(winner.maxBill)}</span> USDG, and{" "}
              <span className="num">{formatUsdg(released)}</span> USDG of your budget returns right
              away.
            </p>
            <div className="delivery">
              <div className="horizon horizon-static" aria-hidden="true">
                <span
                  className="horizon-past"
                  style={{ width: `${(winner.deliveryMin / deadlineMin) * 100}%` }}
                />
                <span
                  className="sun"
                  style={{ left: `${(winner.deliveryMin / deadlineMin) * 100}%` }}
                />
              </div>
              <div className="horizon-labels num">
                <span>T 00:00</span>
                <span>Projected finish {formatClock(winner.deliveryMin)}</span>
                <span>D {formatClock(deadlineMin)}</span>
              </div>
            </div>
          </div>
        )}
        {phase === "closed" && !winner && (
          <div className="result result-none" role="status">
            <p className="result-line">
              No offer fits a {formatUsdg(budget)} USDG budget with a {windowH}h window. Nobody is
              awarded, and the full budget returns to you at T + {mmss(AWARD_DEADLINE_SECONDS)}.
            </p>
            <p className="help">Try a larger budget or a longer window.</p>
          </div>
        )}
      </div>
    </div>
  );
}
