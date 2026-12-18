"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { WINDOWS_H, type WindowH } from "@/lib/dawnbid";
import { formatRate, getModel, WINDOW_FACTOR } from "@/lib/models";
import { estimateFor, parseMicro, updateDraft, useAppState, type Draft } from "@/lib/store";
import { draftProblems } from "./NewBatch";
import { Empty, FlowSteps, Loading, PageHead, Usdg } from "./ui";

type Kind = "bookable" | "estimate" | "unavailable";

function classify(d: Draft, w: WindowH): { kind: Kind; reason: string; estimate: bigint | null } {
  const m = getModel(d.model)!;
  const b = d.batch!;
  const budget = parseMicro(d.budget) ?? BigInt(0);
  if (!m.windows.includes(w))
    return { kind: "unavailable", reason: `No provider offers ${m.name} with a ${w}h window right now.`, estimate: null };
  if (d.regions.length && !m.regions.some((r) => d.regions.includes(r as never)))
    return {
      kind: "unavailable",
      reason: `Your region limit (${d.regions.join(", ")}) leaves no ready provider. This model runs in ${m.regions.join(", ")}.`,
      estimate: null,
    };
  const est = estimateFor(d.model, w, b.inputTokens, b.maxOutputTokens)!;
  if (est > budget)
    return {
      kind: "estimate",
      reason: "The market estimate is above your budget, so bids may not come in. If none do, you get the full budget back.",
      estimate: est,
    };
  return { kind: "bookable", reason: "Fits your budget at recent rates.", estimate: est };
}

const KIND_LABEL: Record<Kind, string> = {
  bookable: "Bookable",
  estimate: "Estimate only",
  unavailable: "Not available",
};

export function Compare() {
  const s = useAppState();
  const router = useRouter();
  if (!s.hydrated) return <Loading what="your draft" />;
  const d = s.draft;
  const problems = draftProblems(d, s.usdg);

  if (problems.length) {
    return (
      <div className="ap-page">
        <PageHead label="New batch" title="Compare windows" actions={<FlowSteps current={1} reachable={0} />} />
        <div className="card">
          <Empty
            title="Finish the batch first"
            action={
              <Link href="/app/new" className="btn btn-primary">
                Back to the batch
              </Link>
            }
          >
            {problems[0]}
          </Empty>
        </div>
      </div>
    );
  }

  const m = getModel(d.model)!;
  const rows = WINDOWS_H.map((w) => ({ w, ...classify(d, w) }));
  const counts = {
    bookable: rows.filter((r) => r.kind === "bookable").length,
    estimate: rows.filter((r) => r.kind === "estimate").length,
    unavailable: rows.filter((r) => r.kind === "unavailable").length,
  };
  const picked = rows.find((r) => r.w === d.windowH)!;
  const now = Date.now();

  return (
    <div className="ap-page">
      <PageHead label="New batch" title="Compare delivery windows" actions={<FlowSteps current={1} reachable={2} />}>
        {d.batch!.rows.toLocaleString("en-US")} rows on {m.name}, budget <Usdg micro={parseMicro(d.budget)!} />. Each
        estimate is the most this file could cost at recent rates, if every row used its full max_tokens.
      </PageHead>

      <div className="cp-legend small" aria-label="Summary">
        <span className="cp-key is-bookable">{counts.bookable} bookable</span>
        <span className="cp-key is-estimate">{counts.estimate} estimate only</span>
        <span className="cp-key is-unavailable">{counts.unavailable} not available</span>
      </div>

      <div className="cp-grid" role="radiogroup" aria-label="Delivery window">
        {rows.map((r) => {
          const f = WINDOW_FACTOR[r.w];
          const selected = d.windowH === r.w;
          return (
            <button
              key={r.w}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={r.kind === "unavailable"}
              className={`cp-card is-${r.kind} ${selected ? "is-selected" : ""}`}
              onClick={() => updateDraft({ windowH: r.w })}
            >
              <span className="cp-top">
                <span className="cp-w num">{r.w}h</span>
                <span className={`chip ${r.kind === "bookable" ? "chip-success" : r.kind === "estimate" ? "chip-warning" : "chip-neutral"}`}>
                  {KIND_LABEL[r.kind]}
                </span>
              </span>
              {r.estimate !== null ? (
                <span className="cp-est">
                  <span className="cp-cap">Up to</span>
                  <Usdg micro={r.estimate} />
                </span>
              ) : (
                <span className="cp-est cp-none">No routes</span>
              )}
              <span className="cp-rates small">
                {r.kind !== "unavailable" ? (
                  <>
                    <span className="num">{formatRate(m.rateIn * f)}</span> in ·{" "}
                    <span className="num">{formatRate(m.rateOut * f)}</span> out per 1M
                  </>
                ) : (
                  " "
                )}
              </span>
              <span className="cp-due small muted">
                Due {new Date(now + r.w * 3600_000).toLocaleString("en-US", { weekday: "short", hour: "2-digit", minute: "2-digit" })}
              </span>
              <span className="cp-reason small">{r.reason}</span>
            </button>
          );
        })}
      </div>

      <div className="nb-footer card">
        <div className="nb-footer-copy">
          {picked.kind === "unavailable" ? (
            <p>The {picked.w}h window is not available. Pick another window.</p>
          ) : (
            <p>
              <strong>{picked.w}h window.</strong>{" "}
              {picked.kind === "estimate"
                ? "You can still fund it, but bids may not reach your budget."
                : "Bids open for 2 minutes after you fund, and the lowest eligible max bill wins."}
            </p>
          )}
        </div>
        <div className="ap-actions">
          <Link href="/app/new" className="btn btn-secondary btn-lg">
            Back
          </Link>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={picked.kind === "unavailable"}
            onClick={() => router.push("/app/new/confirm")}
          >
            Review and fund
          </button>
        </div>
      </div>
    </div>
  );
}
