"use client";

import { useEffect, useRef } from "react";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";

export const TIMEFRAMES = [
  { label: "1m", interval: "1m" },
  { label: "15m", interval: "15m" },
  { label: "1h", interval: "1h" },
  { label: "4h", interval: "4h" },
  { label: "1D", interval: "1d" },
];

export default function CandlestickChart({
  symbol,
  timeframe,
  height,
}: {
  symbol: string;
  timeframe: string;
  height: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const resizeHandlerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    let cancelled = false;

    import("lightweight-charts").then(({ createChart, ColorType, CandlestickSeries }) => {
      if (cancelled || !containerRef.current) return;

      const chart = createChart(containerRef.current, {
        layout: {
          background: { type: ColorType.Solid, color: "#ffffff" },
          textColor: "#8A8F99",
          attributionLogo: false,
        },
        grid: {
          vertLines: { color: "#F2F4F7" },
          horzLines: { color: "#F2F4F7" },
        },
        width: containerRef.current.clientWidth,
        height,
        timeScale: { timeVisible: true, secondsVisible: false, borderColor: "#E9ECF1" },
        rightPriceScale: { borderColor: "#E9ECF1" },
        crosshair: { mode: 0 },
        handleScroll: {
          mouseWheel: true,
          pressedMouseMove: true,
          horzTouchDrag: true,
          vertTouchDrag: true,
        },
        handleScale: {
          axisPressedMouseMove: true,
          mouseWheel: true,
          pinch: true,
        },
      });

      if (cancelled) {
        chart.remove();
        return;
      }

      const series = chart.addSeries(CandlestickSeries, {
        upColor: "#22B573",
        downColor: "#F04A4A",
        borderVisible: false,
        wickUpColor: "#22B573",
        wickDownColor: "#F04A4A",
      });

      chartRef.current = chart;
      seriesRef.current = series;

      const handleResize = () => {
        if (containerRef.current) {
          chart.applyOptions({ width: containerRef.current.clientWidth });
        }
      };
      window.addEventListener("resize", handleResize);
      resizeHandlerRef.current = handleResize;
    });

    return () => {
      cancelled = true;
      if (chartRef.current) {
        if (resizeHandlerRef.current) window.removeEventListener("resize", resizeHandlerRef.current);
        resizeHandlerRef.current = null;
        chartRef.current.remove();
        chartRef.current = null;
        seriesRef.current = null;
      }
    };
  }, [height]);

  useEffect(() => {
    let isMounted = true;
    let ws: WebSocket | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout>;

    const waitForSeries = async () => {
      let attempts = 0;
      while (!seriesRef.current && isMounted && attempts < 50) {
        await new Promise((r) => setTimeout(r, 100));
        attempts++;
      }
    };

    const loadHistoricalAndConnect = async () => {
      await waitForSeries();
      if (!isMounted || !seriesRef.current) return;

      try {
        const res = await fetch(
          `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${timeframe}&limit=200`
        );
        const raw = await res.json();
        // Binance kline rows: [openTime, open, high, low, close, ...]
        const candles = (raw as [number, string, string, string, string][]).map((k) => ({
          time: Math.floor(k[0] / 1000) as UTCTimestamp,
          open: parseFloat(k[1]),
          high: parseFloat(k[2]),
          low: parseFloat(k[3]),
          close: parseFloat(k[4]),
        }));
        if (isMounted && seriesRef.current) {
          seriesRef.current.setData(candles);
          chartRef.current?.timeScale().fitContent();
        }
      } catch (err) {
        console.error("Failed to load candles:", err);
      }

      if (!isMounted) return;

      const connect = () => {
        const wsSymbol = symbol.toLowerCase();
        ws = new WebSocket(`wss://stream.binance.com:9443/ws/${wsSymbol}@kline_${timeframe}`);

        ws.onmessage = (event) => {
          if (!isMounted || !seriesRef.current) return;
          const data = JSON.parse(event.data);
          const k = data.k;
          seriesRef.current.update({
            time: Math.floor(k.t / 1000) as UTCTimestamp,
            open: parseFloat(k.o),
            high: parseFloat(k.h),
            low: parseFloat(k.l),
            close: parseFloat(k.c),
          });
        };

        ws.onclose = () => {
          if (isMounted) reconnectTimeout = setTimeout(connect, 2000);
        };
        ws.onerror = () => ws?.close();
      };

      connect();
    };

    loadHistoricalAndConnect();

    return () => {
      isMounted = false;
      clearTimeout(reconnectTimeout);
      ws?.close();
    };
  }, [symbol, timeframe]);

  return <div ref={containerRef} />;
}
