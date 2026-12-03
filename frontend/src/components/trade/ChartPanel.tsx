"use client";

import { useState } from "react";
import CandlestickChart, { TIMEFRAMES } from "./CandlestickChart";
import OrderBook from "./OrderBook";

/**
 * The one chart used across the app (Trade page and Quotes coin page), so every chart
 * looks and behaves the same: timeframe chips, live Binance candlesticks, and the order book.
 */
export default function ChartPanel({
  symbol,
  height = 300,
  showOrderBook = true,
  orderBookClassName = "px-4 pb-4",
}: {
  symbol: string;
  height?: number;
  showOrderBook?: boolean;
  orderBookClassName?: string;
}) {
  const [timeframe, setTimeframe] = useState("15m");

  return (
    <>
      <div className="flex gap-1 px-3 py-2 shrink-0" role="tablist" aria-label="Chart timeframe">
        {TIMEFRAMES.map((tf) => (
          <button
            key={tf.interval}
            type="button"
            role="tab"
            aria-selected={timeframe === tf.interval}
            onClick={() => setTimeframe(tf.interval)}
            className={`h-7 px-3 rounded-full text-[12px] font-medium ${
              timeframe === tf.interval ? "bg-primary-tint text-primary" : "text-ink-2"
            }`}
          >
            {tf.label}
          </button>
        ))}
      </div>
      <div className="shrink-0">
        <CandlestickChart symbol={symbol} timeframe={timeframe} height={height} />
      </div>
      {showOrderBook && (
        <div className={orderBookClassName}>
          <OrderBook symbol={symbol} />
        </div>
      )}
    </>
  );
}
