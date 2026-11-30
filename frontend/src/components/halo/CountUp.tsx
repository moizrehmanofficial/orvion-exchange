"use client";

import { useEffect, useRef, useState } from "react";

export default function CountUp({ value, format }: { value: number; format?: (n: number) => string }) {
  const [v, setV] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      // No animation: jump to the value on the next frame
      const raf = requestAnimationFrame(() => {
        from.current = value;
        setV(value);
      });
      return () => cancelAnimationFrame(raf);
    }
    const start = from.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 850);
      const e = 1 - Math.pow(1 - p, 3);
      const cur = start + (value - start) * e;
      from.current = cur;
      setV(cur);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <>{(format ?? ((n: number) => Math.round(n).toString()))(v)}</>;
}