import type { Camera } from "@/lib/line3d";

// What Thread.tsx and the scenes tell each other. Thread carries one object
// down the page; while it is on its way, the scene it left and the scene it is
// going to must not show it as well. Without Thread nothing is ever off.

/** The things Thread can take off the page (selectors in landing-thread.css). */
export type Part = "hero" | "ring" | "bar" | "sheet" | "pile" | "row" | "file" | "money" | "rates" | "stack" | "globe" | "pins" | "faq";

export const thread: {
  off: Set<Part>;
  /** How far the cards of the opening are on their way, 0 to 1. */
  away: number;
  /** Seconds of the escrow story that Thread has already told on the way there. */
  lead: number;
  /** The opening as last drawn, and how far each GPU was out of its server. */
  hero?: { cam: Camera; yaw: number; pitch: number; scale: number; spin: number; out: number[] };
  /** Where the zoom section stands in its own scroll. */
  ring: { p: number; sway: number };
  /** The two stacks of the escrow panel, as last drawn. */
  coins?: { x: number[]; floor: number; r: number; held: number; back: number };
  /** The rule of the rates: `count` ticks from x0, those under the deadlines, and which of these is lit. */
  rail?: { x0: number; step: number; count: number; stops: number[]; lit: number; y: number };
} = { off: new Set(), away: 0, lead: 0, ring: { p: 0, sway: 0 } };

export const isOff = (part: Part) => thread.off.has(part);
