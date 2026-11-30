"use client";

import { useEffect, useRef, useState } from "react";

export interface LiveTicker {
  price: number;
  change24h: number;
  quoteVolume: number;
  /** Direction of the last price move, for the flash effect */
  tick: "up" | "down" | null;
}

/**
 * Live prices from Binance's public 24h mini-ticker stream (read-only market data, no account).
 * Returns a map symbol -> ticker. Pages fall back to the API prices until the first message.
 */
export function useLiveTickers(symbols: string[]): Record<string, LiveTicker> {
  const [tickers, setTickers] = useState<Record<string, LiveTicker>>({});
  const lastPrice = useRef<Record<string, number>>({});
  const key = symbols.join(",");

  useEffect(() => {
    if (!key) return;
    let alive = true;
    let ws: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout>;

    const connect = () => {
      const streams = key
        .split(",")
        .map((s) => `${s.toLowerCase()}@miniTicker`)
        .join("/");
      ws = new WebSocket(`wss://stream.binance.com:9443/stream?streams=${streams}`);

      ws.onmessage = (event) => {
        if (!alive) return;
        const d = JSON.parse(event.data)?.data;
        if (!d?.s) return;
        const price = parseFloat(d.c);
        const open = parseFloat(d.o);
        const prev = lastPrice.current[d.s];
        lastPrice.current[d.s] = price;
        setTickers((t) => ({
          ...t,
          [d.s]: {
            price,
            change24h: open ? ((price - open) / open) * 100 : 0,
            quoteVolume: parseFloat(d.q) || 0,
            tick: prev === undefined || prev === price ? t[d.s]?.tick ?? null : price > prev ? "up" : "down",
          },
        }));
      };
      ws.onclose = () => {
        if (alive) retry = setTimeout(connect, 3000);
      };
      ws.onerror = () => ws?.close();
    };

    connect();
    return () => {
      alive = false;
      clearTimeout(retry);
      ws?.close();
    };
  }, [key]);

  return tickers;
}
