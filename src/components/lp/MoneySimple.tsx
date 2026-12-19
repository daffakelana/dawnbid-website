import { Reveal } from "./Reveal";

// Where the money goes, as a receipt: what you put in, what the job cost and
// what comes back, then the two automatic refunds. Worked example from the
// whitepaper, rounded to cents (cost 1.155 shows as 1.16, the rest is 0.84).
const ROWS = [
  { k: "You fund", note: "Held in escrow. Nobody is paid yet.", v: "2.00" },
  { k: "The job costs", note: "Tokens Provider B ran, plus the 5% fee.", v: "1.16" },
  { k: "Back to you", note: "Whatever the job didn't use.", v: "0.84", back: true },
];

const REFUNDS = [
  { k: "No bid fits", v: "Full refund within 5 minutes" },
  { k: "Provider misses the deadline", v: "Refund 1 hour after it" },
];

export function MoneySimple() {
  return (
    <Reveal className="ms" threshold={0.3}>
      <ol className="ms-rows">
        {ROWS.map((r, i) => (
          <li key={r.k} className={r.back ? "is-back" : undefined} style={{ ["--i" as string]: i }}>
            <span className="ms-k">
              {r.k}
              <span className="ms-note">{r.note}</span>
            </span>
            <span className="ms-v num">{r.v} USDG</span>
          </li>
        ))}
      </ol>
      <div className="ms-refunds">
        <p className="ms-refunds-k">If something goes wrong</p>
        <ul>
          {REFUNDS.map((r) => (
            <li key={r.k}>
              <span>{r.k}</span>
              <span className="ms-refund-v">{r.v}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="ms-foot">Example job, rounded to cents. Network gas is paid separately in ETH.</p>
    </Reveal>
  );
}
