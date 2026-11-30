"use client";

import { useEffect, useState } from "react";

export default function Sparkline({ symbol, isUp }: { symbol: string; isUp: boolean }) {
  const [points, setPoints] = useState<number[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=1h&limit=24`)
      .then((res) => res.json())
      .then((raw) => {
        if (cancelled) return;
        // Binance kline rows: index 4 is the close price
        const closes = (raw as string[][]).map((k) => parseFloat(k[4]));
        setPoints(closes);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [symbol]);

  if (points.length === 0) return <div className="w-16 h-8" />;

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const width = 64;
  const height = 32;

  const path = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * width;
      const y = height - ((p - min) / range) * height;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width={width} height={height} className="shrink-0">
      <path d={path} fill="none" stroke={isUp ? "#16a34a" : "#ef4444"} strokeWidth="1.5" />
    </svg>
  );
}