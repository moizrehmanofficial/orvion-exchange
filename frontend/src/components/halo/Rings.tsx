"use client";

import { useEffect, useState } from "react";

export interface RingItem {
  value: number; // 0 to 1
  color: string;
  r: number;
}

export default function Rings({ items }: { items: RingItem[] }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 120);
    return () => clearTimeout(t);
  }, []);

  return (
    <svg viewBox="0 0 150 150" width="150" height="150" role="img" aria-label="Today's progress rings">
      {items.map((it) => {
        const C = 2 * Math.PI * it.r;
        const f = ready ? Math.max(0, Math.min(1, it.value)) : 0;
        return (
          <g key={it.r}>
            <circle cx="75" cy="75" r={it.r} fill="none" stroke={it.color} strokeOpacity=".17" strokeWidth="12" />
            <circle
              className="h-ring"
              cx="75"
              cy="75"
              r={it.r}
              fill="none"
              stroke={it.color}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - f)}
              transform="rotate(-90 75 75)"
            />
          </g>
        );
      })}
    </svg>
  );
}