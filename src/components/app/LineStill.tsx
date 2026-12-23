"use client";

import { useEffect, useRef } from "react";
import { GPU, camera, drawGpu, drawSolid, placed, rounded, skinFor, wires, type Camera, type Line, type P3, type Skin } from "@/lib/line3d";
import { GPU_IN, SLOT, TOWER, clipAbove, drawPile, drawTower, sized } from "@/lib/lineAuction";
import { startStage } from "@/components/lp/motion";

// The pictures of the app, drawn with the same thin lines and the same objects
// as the opening of the landing page: coins, a server with its GPU, and a stack
// of sheets. They do not move.
export type LineStillName = "coins" | "rack" | "file";

type G = CanvasRenderingContext2D;
const YAW = Math.PI / 4;
const TURN = Math.SQRT1_2;
/** A place on the floor: `x` to the right on screen, `z` towards the viewer. */
const floor = (x: number, z: number): P3 => [(x - z) * TURN, 0, (x + z) * TURN];

function drawFile(g: G, cam: Camera, skin: Skin, sheets: number) {
  const out = rounded(1.75, 2.35, 0.08);
  const at = (y: number) => out.map(([x, z]): P3 => [x, y, z]);
  for (let i = 0; i < sheets; i++) drawSolid(g, cam, at(i * 0.17 + 0.035), at(i * 0.17), { skin, width: 1 });
  const top = (sheets - 1) * 0.17 + 0.035;
  const rows = [-0.56, -0.28, 0, 0.28, 0.56];
  const row = (x: number, a: number, b: number): Line => ({ pts: [[x, top, a], [x, top, b]], close: false });
  wires(g, cam, rows.map((x) => row(x, -0.86, -0.6)), "#00b97c", 2.4);
  wires(g, cam, rows.map((x, i) => row(x, -0.4, i % 2 ? 0.6 : 0.86)), skin.det, 1.4);
}

function drawRack(g: G, cam: Camera, skin: Skin) {
  const at = floor(-0.34, -0.2);
  drawTower(g, cam, at, { skin, alpha: 1, lamp: 1 });
  g.save();
  clipAbove(g, placed(cam, at), TOWER.H, SLOT.X, SLOT.Z);
  drawGpu(g, sized(cam, [at[0], TOWER.H + (GPU.H + 0.12) * GPU_IN, at[2]], GPU_IN), { skin, ry: -Math.PI / 2, fill: 1 });
  g.restore();
  drawPile(g, cam, floor(0.72, 0.62), 5, { skin, fill: 1 });
}

function drawMoney(g: G, cam: Camera, skin: Skin) {
  drawPile(g, cam, floor(-0.52, -0.2), 14, { skin });
  drawPile(g, cam, floor(0.6, 0.24), 6, { skin, fill: 1 });
}

const VIEW: Record<LineStillName, { wide: number; mid: number; draw: (g: G, cam: Camera, skin: Skin, w: number) => void }> = {
  coins: { wide: 3, mid: 0.62, draw: drawMoney },
  rack: { wide: 3.1, mid: 0.78, draw: drawRack },
  file: { wide: 3.2, mid: 0.24, draw: (g, cam, skin, w) => drawFile(g, cam, skin, w < 90 ? 3 : 5) },
};

export function LineStill({ name, alt = "" }: { name: LineStillName; alt?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const { wide, mid, draw } = VIEW[name];
    return startStage(
      ref.current,
      ({ g, w, h, dark }) => draw(g, camera({ yaw: YAW, pitch: 0.58, scale: w / wide, x: w / 2, y: h / 2, at: [0, mid, 0] }), skinFor(dark), w),
      { still: true },
    ).stop;
  }, [name]);

  return <canvas ref={ref} {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })} />;
}
