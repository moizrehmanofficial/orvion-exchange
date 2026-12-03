"use client";

import { useEffect, useRef, useState } from "react";
import { fmtPrice, fmtQty, baseAsset } from "@/lib/format";
import { Skeleton } from "@/components/ui";

interface Level {
  price: number;
  quantity: number;
}

const ROWS = 7;

/** Live order book from Binance's public depth stream (market reference only) */
export default function OrderBook({
  symbol,
  rows = ROWS,
  className = "bg-card rounded-card py-3",
}: {
  symbol: string;
  /** Price levels shown on each side */
  rows?: number;
  className?: string;
}) {
  const [book, setBook] = useState<{ bids: Level[]; asks: Level[] } | null>(null);
  const [bookSymbol, setBookSymbol] = useState(symbol);
  const lastMid = useRef<number | null>(null);
  const [midDir, setMidDir] = useState<"up" | "down">("up");

  // Clear the old coin's book as soon as the symbol changes
  if (symbol !== bookSymbol) {
    setBookSymbol(symbol);
    setBook(null);
  }

  useEffect(() => {
    let alive = true;
    let ws: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout>;
    lastMid.current = null;

    const toLevels = (list: [string, string][] = []) =>
      list.map(([p, q]) => ({ price: parseFloat(p), quantity: parseFloat(q) }));

    const connect = () => {
      ws = new WebSocket(`wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@depth20@100ms`);
      ws.onmessage = (event) => {
        if (!alive) return;
        const d = JSON.parse(event.data);
        const next = { bids: toLevels(d.bids), asks: toLevels(d.asks) };
        const mid = next.bids[0]?.price;
        if (mid !== undefined && lastMid.current !== null && mid !== lastMid.current) {
          setMidDir(mid > lastMid.current ? "up" : "down");
        }
        if (mid !== undefined) lastMid.current = mid;
        setBook(next);
      };
      ws.onclose = () => {
        if (alive) retry = setTimeout(connect, 2000);
      };
      ws.onerror = () => ws?.close();
    };

    connect();
    return () => {
      alive = false;
      clearTimeout(retry);
      ws?.close();
    };
  }, [symbol]);

  const asks = (book?.asks || []).slice(0, rows).reverse();
  const bids = (book?.bids || []).slice(0, rows);
  const maxQty = Math.max(1e-9, ...asks.map((a) => a.quantity), ...bids.map((b) => b.quantity));
  const mid = book?.bids?.[0]?.price;

  const Row = ({ l, side }: { l: Level; side: "ask" | "bid" }) => (
    <div className="relative flex justify-between text-[12px] leading-[22px] px-2">
      <span
        className={`absolute inset-y-[2px] right-0 rounded-sm ${side === "ask" ? "bg-danger/10" : "bg-success/10"}`}
        style={{ width: `${(l.quantity / maxQty) * 100}%` }}
      />
      <span className={`relative num font-medium ${side === "ask" ? "text-danger" : "text-success"}`}>{fmtPrice(l.price)}</span>
      <span className="relative num text-ink">{fmtQty(l.quantity)}</span>
    </div>
  );

  return (
    <div className={className}>
      <div className="flex justify-between text-[11px] text-ink-2 px-2 mb-1">
        <span>Price (USDT)</span>
        <span>Qty ({baseAsset(symbol)})</span>
      </div>

      {!book ? (
        <div className="space-y-1.5 px-2 py-1">
          {Array.from({ length: rows * 2 + 1 }).map((_, i) => (
            <Skeleton key={i} className="h-4" />
          ))}
        </div>
      ) : (
        <>
          {asks.map((a, i) => (
            <Row key={`a${i}`} l={a} side="ask" />
          ))}
          <div className={`num text-center text-[20px] font-bold py-1.5 ${midDir === "up" ? "text-success" : "text-danger"}`}>
            {mid ? fmtPrice(mid) : "—"}
          </div>
          {bids.map((b, i) => (
            <Row key={`b${i}`} l={b} side="bid" />
          ))}
        </>
      )}

      <p className="text-[10px] text-ink-3 text-right px-2 mt-2">Market reference: Binance</p>
    </div>
  );
}
