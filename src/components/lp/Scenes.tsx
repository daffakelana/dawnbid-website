import type { CSSProperties } from "react";
import { Reveal } from "./Reveal";
import { Coins, FileStack, P, Tag, Tower, Vault, Box } from "./Scene3D";

const d = (i: number) => ({ "--i": i }) as CSSProperties;

/**
 * The opening scene: the whitepaper's worked order as one machine. Your batch
 * drops into the escrow vault, three GPU towers bid, and B, the cheapest one
 * that makes the 07:00 deadline, lights up.
 */
export function HeroScene() {
  const [ax, ay] = P(55, 195, 72);
  const [bx, by] = P(125, 60, 0);
  return (
    <Reveal className="sc3 sc3-hero" threshold={0.15}>
      <svg
        viewBox="-290 -150 600 470"
        role="img"
        aria-label="Your batch drops into an escrow vault holding 2.000 USDG. Three GPU servers bid: A at 1.890 USDG is ready at 02:15, B at 1.575 is ready at 05:10 and wins, C at 1.260 is ready at 08:00, after the 07:00 deadline."
      >
        <Box x={-24} y={-24} z={-12} w={330} d={306} h={12} className="plat3" />
        <Tower x={0} y={0} w={60} d={60} className="sc3-in sc3-tower" style={d(0)} />
        <Tower x={95} y={0} w={60} d={60} lit className="sc3-in sc3-tower is-won" style={d(1)} />
        <Tower x={190} y={0} w={60} d={60} className="sc3-in sc3-tower is-late" style={d(2)} />
        <line className="beam3 sc3-fade" x1={ax} y1={ay} x2={bx} y2={by} style={d(6)} />
        <Vault x={10} y={150} w={90} d={90} h={72} className="sc3-in" style={d(3)} />
        <FileStack x={30} y={170} z={124} w={50} d={50} sheets={3} gap={7} className="sc3-drop" style={d(4)} />
        <Coins cx={205} cy={215} r={26} n={7} t={6} className="sc3-in" style={d(5)} />
        <Tag at={[30, 30, 104]} label="A  1.890" sub="02:15 · higher" className="sc3-tag" style={d(7)} />
        <Tag at={[125, 30, 150]} label="B  1.575" sub="05:10 · wins" tone="won" className="sc3-tag" style={d(8)} />
        <Tag at={[220, 30, 104]} label="C  1.260" sub="08:00 · too late" tone="late" className="sc3-tag" style={d(9)} />
        <Tag at={[205, 215, 48]} label="2.000 USDG" sub="in escrow" className="sc3-tag" style={d(10)} />
      </svg>
    </Reveal>
  );
}

/** One coin per 0.1 USDG, so the three stacks add up by sight: 20 = 12 + 8. */
export function CoinStack({ n, tone = "", label }: { n: number; tone?: "" | "paid" | "back"; label: string }) {
  return (
    <svg viewBox="-48 -150 96 178" className={`cs3 ${tone ? `is-${tone}` : ""}`} role="img" aria-label={label}>
      <Coins cx={0} cy={0} r={30} n={n} t={6} />
    </svg>
  );
}

/** The batch file, big, for the "One file in" section. */
export function FileScene() {
  return (
    <Reveal className="sc3 sc3-file" threshold={0.25}>
      <svg viewBox="-140 -110 400 240" role="img" aria-label="A batch file: a stack of sheets, each line one request.">
        <FileStack x={0} y={0} w={170} d={128} sheets={5} gap={10} className="sc3-file-stack" />
        <Tag at={[170, 0, 54]} label="support-tickets.jsonl" sub="10,000 rows" className="sc3-tag" style={d(4)} />
      </svg>
    </Reveal>
  );
}

/** A provider's rack and what it earns. */
export function ProviderScene() {
  return (
    <Reveal className="sc3 sc3-prov" threshold={0.25}>
      <svg viewBox="-150 -230 330 380" role="img" aria-label="A GPU rack with one unit running a batch, next to a stack of USDG it has earned.">
        <Tower x={0} y={0} w={86} d={70} units={7} unit={20} lit className="sc3-in sc3-rack" />
        <Coins cx={150} cy={95} r={24} n={6} t={6} className="sc3-in is-back" style={d(3)} />
        <Tag at={[150, 95, 44]} label="Paid in USDG" className="sc3-tag" style={d(5)} />
      </svg>
    </Reveal>
  );
}
