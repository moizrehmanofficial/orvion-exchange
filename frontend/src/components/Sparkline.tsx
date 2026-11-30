"use client";

import { useEffect, useId, useState } from "react";

/** Small area chart of the last 24 hourly closes (Binance public klines) */
export default function Sparkline({
  symbol,
  isUp,
  width = 120,
  height = 36,
}: {
  symbol: string;
  isUp: boolean;
  width?: number;
  height?: number;
}) {
  const [points, setPoints] = useState<number[]>([]);
  const gradientId = useId();

  useEffect(() => {
    let cancelled = false;
    fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=1h&limit=24`)
      .then((res) => res.json())
      .then((raw) => {
        if (cancelled || !Array.isArray(raw)) return;
        // Binance kline rows: index 4 is the close price
        setPoints((raw as string[][]).map((k) => parseFloat(k[4])));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [symbol]);

  if (points.length < 2) {
    return <div style={{ width: "100%", height }} className="rounded-field bg-[#e9ecf1]/60 animate-pulse" />;
  }

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const pad = 2;
  const xy = points.map((p, i) => [
    (i / (points.length - 1)) * width,
    pad + (height - pad * 2) - ((p - min) / range) * (height - pad * 2),
  ]);
  const line = xy.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;
  const color = isUp ? "#22B573" : "#F04A4A";

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
