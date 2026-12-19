"use client";

import { useEffect, useState } from "react";

// A small reverse auction in one number: the price falls from the first bid
// to the winning one, once. Values are the whitepaper's worked example.
const FROM = 1.89;
const TO = 1.575;

export function HeroTicker() {
  const [v, setV] = useState(TO);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const start = performance.now() + 500;
    const tick = (now: number) => {
      const t = Math.min(Math.max((now - start) / 1800, 0), 1);
      const e = 1 - Math.pow(1 - t, 3);
      setV(FROM + (TO - FROM) * e);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    setV(FROM);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <p className="ht">
      <span className="ht-k">Example auction, winning bid</span>
      <span className="ht-v num" aria-hidden="true">
        {v.toFixed(6)} USDG
      </span>
      <span className="sr-only">1.575000 USDG</span>
    </p>
  );
}
