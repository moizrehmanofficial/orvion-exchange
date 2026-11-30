"use client";

import { useState, useEffect, useRef } from "react";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { ClockIcon, CheckIcon, TrendUpIcon, TrendDownIcon, ShieldIcon, BackIcon } from "@/components/icons";
import { useCountdown } from "@/hooks/useCountdown";
import { apiErrorMessage } from "@/lib/apiError";

const SELF_TRADE_MIN_BALANCE = 5000;
const COINS = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "ADAUSDT"];

interface Signal {
  _id: string;
  title: string;
  coin: string;
  direction: "buy" | "sell";
  durationMinutes: number;
  followerCount: number;
}

interface Order {
  _id: string;
  coin: string;
  direction: "buy" | "sell";
  marginAmount: number;
  profitAmount: number;
  entryPrice: number;
  exitPrice?: number;
  expiresAt: string;
  status: "active" | "completed" | "cancelled";
  openedAt: string;
}

interface OrderBookLevel {
  price: number;
  quantity: number;
}

interface OrderBookData {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
}

interface WalletData {
  tradingBalance: number;
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between py-1.5 text-sm">
      <span className="text-slate-400">{label}</span>
      <span className="text-slate-800 font-medium">{value}</span>
    </div>
  );
}

function DirectionBadge({ direction }: { direction: "buy" | "sell" }) {
  const isBuy = direction === "buy";
  return (
    <span
      className={`flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full uppercase ${
        isBuy ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"
      }`}
    >
      {isBuy ? <TrendUpIcon /> : <TrendDownIcon />}
      {direction}
    </span>
  );
}

// ─── Chart ───────────────────────────────────────────────
const TIMEFRAMES = [
  { label: "1m", interval: "1m" },
  { label: "15m", interval: "15m" },
  { label: "1h", interval: "1h" },
  { label: "4h", interval: "4h" },
  { label: "1D", interval: "1d" },
];

function CandlestickChart({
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
          textColor: "#64748b",
          attributionLogo: false,
        },
        grid: {
          vertLines: { color: "#f1f5f9" },
          horzLines: { color: "#f1f5f9" },
        },
        width: containerRef.current.clientWidth,
        height,
        timeScale: { timeVisible: true, secondsVisible: false, borderColor: "#e2e8f0" },
        rightPriceScale: { borderColor: "#e2e8f0" },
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
        upColor: "#16a34a",
        downColor: "#ef4444",
        borderVisible: false,
        wickUpColor: "#16a34a",
        wickDownColor: "#ef4444",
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

function CandlestickIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <line x1="6" y1="3" x2="6" y2="21" stroke="#16a34a" strokeWidth="1.5" />
      <rect x="4" y="8" width="4" height="7" rx="0.5" fill="#16a34a" />
      <line x1="12" y1="2" x2="12" y2="14" stroke="#ef4444" strokeWidth="1.5" />
      <rect x="10" y="5" width="4" height="6" rx="0.5" fill="#ef4444" />
      <line x1="18" y1="6" x2="18" y2="22" stroke="#16a34a" strokeWidth="1.5" />
      <rect x="16" y="11" width="4" height="8" rx="0.5" fill="#16a34a" />
    </svg>
  );
}

function ChartLauncher({ symbol, onOpen }: { symbol: string; onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      className="w-full flex items-center justify-between bg-white rounded-2xl shadow-sm border border-slate-100 px-4 py-3.5 mb-3"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center">
          <CandlestickIcon />
        </div>
        <div className="text-left">
          <p className="text-sm font-semibold text-slate-900">{symbol.replace("USDT", "")}/USDT Chart</p>
          <p className="text-xs text-slate-400">Tap to view live candlestick chart</p>
        </div>
      </div>
      <span className="text-slate-300 text-lg">›</span>
    </button>
  );
}

function FullscreenChart({ symbol, onClose }: { symbol: string; onClose: () => void }) {
  const [timeframe, setTimeframe] = useState("15m");

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex justify-center">
      <div className="w-full max-w-[430px] bg-white flex flex-col">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 shrink-0">
          <button onClick={onClose} className="text-slate-600">
            <BackIcon />
          </button>
          <h1 className="text-base font-semibold">{symbol.replace("USDT", "")}/USDT</h1>
        </div>

        <div className="flex gap-1 p-2 border-b border-slate-50 shrink-0">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.interval}
              onClick={() => setTimeframe(tf.interval)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                timeframe === tf.interval ? "bg-blue-50 text-blue-600" : "text-slate-400"
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>

        <div className="shrink-0">
          <CandlestickChart symbol={symbol} timeframe={timeframe} height={280} />
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          <OrderBook symbol={symbol} />
        </div>
      </div>
    </div>
  );
}

// ─── Order Book ──────────────────────────────────────────
function OrderBook({ symbol }: { symbol: string }) {
  const [orderBook, setOrderBook] = useState<OrderBookData | null>(null);
  const baseAsset = symbol.replace("USDT", ""); // "BTCUSDT" → "BTC", for the dynamic label

  // Clear the old coin's book as soon as the symbol changes
  const [bookSymbol, setBookSymbol] = useState(symbol);
  if (symbol !== bookSymbol) {
    setBookSymbol(symbol);
    setOrderBook(null);
  }

  useEffect(() => {
    let isMounted = true;
    let ws: WebSocket | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout>;

    const connect = () => {
      const wsSymbol = symbol.toLowerCase();
      ws = new WebSocket(`wss://stream.binance.com:9443/ws/${wsSymbol}@depth20@100ms`);

      ws.onmessage = (event) => {
        if (!isMounted) return;
        const data = JSON.parse(event.data);
        setOrderBook({
          bids: (data.bids || []).map(([price, qty]: [string, string]) => ({
            price: parseFloat(price),
            quantity: parseFloat(qty),
          })),
          asks: (data.asks || []).map(([price, qty]: [string, string]) => ({
            price: parseFloat(price),
            quantity: parseFloat(qty),
          })),
        });
      };

      ws.onclose = () => {
        if (isMounted) {
          reconnectTimeout = setTimeout(connect, 2000);
        }
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      isMounted = false;
      clearTimeout(reconnectTimeout);
      ws?.close();
    };
  }, [symbol]);

  // Single-column list like the reference: asks (red) on top, current price bold in the middle, bids (green) below
  const asks = (orderBook?.asks || []).slice(0, 8).reverse();
  const bids = (orderBook?.bids || []).slice(0, 8);
  const currentPrice = orderBook?.bids?.[0]?.price;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden p-3 h-full">
      <div className="flex justify-between text-[10px] text-slate-400 mb-1.5 px-0.5">
        <span>Price (USDT)</span>
        <span>Quantity ({baseAsset})</span>
      </div>

      {!orderBook ? (
        <p className="text-center text-xs text-slate-400 py-8">Connecting...</p>
      ) : (
        <div>
          {asks.map((a, i) => (
            <div key={`ask-${i}`} className="flex justify-between text-[11px] leading-5">
              <span className="text-red-500 font-mono tabular-nums">{a.price.toFixed(2)}</span>
              <span className="text-slate-500 font-mono tabular-nums">{a.quantity.toFixed(3)}</span>
            </div>
          ))}

          <div className="text-center text-base font-bold text-slate-900 py-1.5 my-1">
            {currentPrice?.toFixed(2) || "—"}
          </div>

          {bids.map((b, i) => (
            <div key={`bid-${i}`} className="flex justify-between text-[11px] leading-5">
              <span className="text-green-600 font-mono tabular-nums">{b.price.toFixed(2)}</span>
              <span className="text-slate-500 font-mono tabular-nums">{b.quantity.toFixed(3)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Long/Short Panel (locked under $5000) ──────────────
const DURATIONS = [
  { label: "60s", seconds: 60 },
  { label: "120s", seconds: 120 },
  { label: "300s", seconds: 300 },
];

function TradePanel({ tradingBalance }: { tradingBalance: number }) {
  const [percent, setPercent] = useState(0);
  const [durationIndex, setDurationIndex] = useState(0);
  const [direction, setDirection] = useState<"long" | "short">("long");
  const [alertMsg, setAlertMsg] = useState("");
  const [now, setNow] = useState(() => new Date());
  const presets = [1, 25, 50, 75, 100];

  // Update every second to keep the time-range display live
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const quantity = (tradingBalance * percent) / 100;
  const durationSeconds = DURATIONS[durationIndex].seconds;
  const endTime = new Date(now.getTime() + durationSeconds * 1000);
  const formatTime = (d: Date) => d.toTimeString().slice(0, 5);

  const handleQuantityInput = (val: string) => {
    const num = parseFloat(val) || 0;
    const newPercent = tradingBalance > 0 ? Math.min(100, Math.max(0, (num / tradingBalance) * 100)) : 0;
    setPercent(Math.round(newPercent));
  };

  const handleTrade = () => {
    if (tradingBalance < SELF_TRADE_MIN_BALANCE) {
      setAlertMsg(
        `Minimum $${SELF_TRADE_MIN_BALANCE.toLocaleString()} Trading Wallet balance is required for self-trading. Your current balance is $${tradingBalance.toFixed(2)}.`
      );
      return;
    }
    // The balance qualifies, but the manual self-trading engine is not built yet,
    // so instead of the button silently doing nothing, we tell the user clearly
    setAlertMsg(
      "Self-trading is coming soon! For now, follow one of our signals from the \"Invited Me\" tab to start earning."
    );
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-3 h-full">
      {/* Long/Short direction selector — ribbon style */}
      <div className="flex rounded-lg overflow-hidden mb-3 h-8">
        <button
          onClick={() => setDirection("long")}
          className={`flex-1 flex items-center justify-center text-xs font-semibold ${
            direction === "long" ? "bg-green-500 text-white" : "bg-green-50 text-green-600"
          }`}
        >
          Long
        </button>
        <button
          onClick={() => setDirection("short")}
          className={`flex-1 flex items-center justify-center text-xs font-semibold ${
            direction === "short" ? "bg-red-500 text-white" : "bg-red-50 text-red-500"
          }`}
        >
          Short
        </button>
      </div>

      <label className="text-[11px] font-medium text-slate-500 mb-1 block">Duration</label>
      <select
        value={durationIndex}
        onChange={(e) => setDurationIndex(parseInt(e.target.value))}
        className="w-full border border-slate-200 rounded-lg px-2.5 py-2 mb-2.5 text-xs"
      >
        {DURATIONS.map((d, i) => (
          <option key={d.label} value={i}>
            {d.label}
          </option>
        ))}
      </select>

      <label className="text-[11px] font-medium text-slate-500 mb-1 block">Time Range</label>
      <div className="w-full border border-slate-200 rounded-lg px-2.5 py-2 mb-2.5 text-xs text-slate-600">
        {formatTime(now)} - {formatTime(endTime)}
      </div>

      <div className="flex justify-between items-center mb-1">
        <label className="text-[11px] font-medium text-slate-500">Quantity</label>
        <span className="text-[11px] text-slate-400">{percent}%</span>
      </div>
      <input
        type="number"
        min={0}
        max={tradingBalance}
        value={quantity.toFixed(2)}
        onChange={(e) => handleQuantityInput(e.target.value)}
        className="w-full border border-slate-200 rounded-lg px-2.5 py-2 mb-2 text-xs font-mono"
      />

      <input
        type="range"
        min={1}
        max={100}
        step={1}
        value={percent}
        onChange={(e) => setPercent(parseInt(e.target.value))}
        className="w-full mb-1.5 accent-blue-600"
      />
      <div className="flex justify-between gap-1 mb-3">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPercent(p)}
            className={`flex-1 text-[9px] py-0.5 rounded font-medium ${
              percent === p ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-400"
            }`}
          >
            {p}%
          </button>
        ))}
      </div>

      <button
        onClick={handleTrade}
        className={`w-full text-white font-semibold py-2.5 rounded-lg mb-2 ${
          direction === "long" ? "bg-green-600 active:bg-green-700" : "bg-red-500 active:bg-red-600"
        }`}
      >
        {direction.toUpperCase()}
      </button>

      <p className="text-[10px] text-slate-400 flex items-center gap-1">
        <span>⇄</span> Available: ${tradingBalance.toFixed(2)}
      </p>

      {alertMsg && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-6" onClick={() => setAlertMsg("")}>
          <div
            className="bg-white rounded-2xl p-5 max-w-[320px] w-full text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 bg-orange-50 text-orange-500 rounded-full flex items-center justify-center mx-auto mb-3">
              <ShieldIcon />
            </div>
            <p className="text-sm font-semibold text-slate-800 mb-1.5">
              {tradingBalance < SELF_TRADE_MIN_BALANCE ? "Self-Trading Unavailable" : "Coming Soon"}
            </p>
            <p className="text-xs text-slate-500 mb-4">{alertMsg}</p>
            <button
              onClick={() => setAlertMsg("")}
              className="w-full bg-blue-600 text-white text-sm font-medium py-2.5 rounded-xl"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Follow Signal Card ──────────────────────────────────
function SignalCard({ signal, onFollow, isPending }: { signal: Signal; onFollow: () => void; isPending: boolean }) {
  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
      <div className="flex justify-between items-start mb-2">
        <p className="font-semibold text-slate-900">{signal.title}</p>
        <DirectionBadge direction={signal.direction} />
      </div>
      <Row label="Trading Pair" value={signal.coin} />
      <Row label="Purchase Duration" value={`${signal.durationMinutes} min`} />
      <Row label="Estimated ROI" value={<span className="text-green-600">68%</span>} />
      <Row label="Followers" value={signal.followerCount} />
      <button
        onClick={onFollow}
        disabled={isPending}
        className="w-full mt-3 bg-blue-600 hover:bg-blue-700 transition text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
      >
        {isPending ? "Following..." : "Follow"}
      </button>
    </div>
  );
}

// ─── Order Card ──────────────────────────────────────────
function OrderCard({ order }: { order: Order }) {
  const countdown = useCountdown(order.expiresAt);
  const isActive = order.status === "active";

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-900">{order.coin}</span>
          <DirectionBadge direction={order.direction} />
        </div>
        {isActive ? (
          <span className="flex items-center gap-1 text-orange-500 text-xs font-medium bg-orange-50 px-2 py-1 rounded-full">
            <ClockIcon /> {countdown}
          </span>
        ) : (
          <span className="flex items-center gap-1 text-green-600 text-xs font-medium bg-green-50 px-2 py-1 rounded-full">
            <CheckIcon /> Completed
          </span>
        )}
      </div>
      <Row label="Margin" value={`$${(order.marginAmount ?? 0).toFixed(2)}`} />
      <Row label="Entry Price" value={`$${(order.entryPrice ?? 0).toFixed(2)}`} />
      {order.exitPrice !== undefined && order.exitPrice !== null && (
        <Row label="Exit Price" value={`$${order.exitPrice.toFixed(2)}`} />
      )}
      <Row label="Estimated ROI" value="68%" />
      <Row label="Profit" value={<span className="text-green-600">+${(order.profitAmount ?? 0).toFixed(2)}</span>} />
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────
export default function TradePage() {
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [tab, setTab] = useState<"orders" | "history" | "invited">("orders");
  const [chartFullscreen, setChartFullscreen] = useState(false);
  const queryClient = useQueryClient();

  const { data: wallet } = useQuery<WalletData>({
    queryKey: ["wallet"],
    queryFn: async () => (await apiClient.get("/wallet")).data,
  });

  const { data: signals, isLoading: signalsLoading } = useQuery<Signal[]>({
    queryKey: ["signals"],
    queryFn: async () => (await apiClient.get("/trade/signals")).data,
    refetchInterval: 10000,
  });

  const { data: orders, isLoading: ordersLoading } = useQuery<Order[]>({
    queryKey: ["orders"],
    queryFn: async () => (await apiClient.get("/trade/orders")).data,
    refetchInterval: 5000,
  });

  const followMutation = useMutation({
    mutationFn: (signalId: string) => apiClient.post("/trade/follow", { signalId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      setTab("orders");
    },
  });

  const activeOrders = orders?.filter((o) => o.status === "active") || [];
  const historicalOrders = orders?.filter((o) => o.status !== "active") || [];

  return (
    <div className="p-3">
      <div className="flex items-center justify-between mb-3">
        <select
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          className="text-base font-semibold text-slate-900 bg-transparent focus:outline-none"
        >
          {COINS.map((c) => (
            <option key={c} value={c}>
              {c.replace("USDT", "")}/USDT
            </option>
          ))}
        </select>
      </div>

      <ChartLauncher symbol={symbol} onOpen={() => setChartFullscreen(true)} />
      {chartFullscreen && (
        <FullscreenChart symbol={symbol} onClose={() => setChartFullscreen(false)} />
      )}

      <div className="grid grid-cols-2 gap-2 mb-3">
        <TradePanel tradingBalance={wallet?.tradingBalance || 0} />
        <OrderBook symbol={symbol} />
      </div>

      <div className="flex bg-slate-100 rounded-xl p-1 mb-4">
        <button
          onClick={() => setTab("orders")}
          className={`flex-1 py-2 rounded-lg text-xs font-medium transition ${tab === "orders" ? "bg-white shadow-sm text-blue-600" : "text-slate-500"}`}
        >
          Orders
        </button>
        <button
          onClick={() => setTab("history")}
          className={`flex-1 py-2 rounded-lg text-xs font-medium transition ${tab === "history" ? "bg-white shadow-sm text-blue-600" : "text-slate-500"}`}
        >
          Historical Orders
        </button>
        <button
          onClick={() => setTab("invited")}
          className={`flex-1 py-2 rounded-lg text-xs font-medium transition ${tab === "invited" ? "bg-white shadow-sm text-blue-600" : "text-slate-500"}`}
        >
          Invited Me
        </button>
      </div>

      {followMutation.isError && (
        <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-3">
          {apiErrorMessage(followMutation.error, "Something went wrong")}
        </div>
      )}

      {tab === "orders" && (
        <div>
          {ordersLoading && <p className="text-slate-400 text-sm">Loading...</p>}
          {!ordersLoading && activeOrders.length === 0 && (
            <div className="text-center py-16">
              <p className="text-slate-400 text-sm">No active orders</p>
            </div>
          )}
          {activeOrders.map((order) => (
            <OrderCard key={order._id} order={order} />
          ))}
        </div>
      )}

      {tab === "history" && (
        <div>
          {ordersLoading && <p className="text-slate-400 text-sm">Loading...</p>}
          {!ordersLoading && historicalOrders.length === 0 && (
            <div className="text-center py-16">
              <p className="text-slate-400 text-sm">No completed orders yet</p>
            </div>
          )}
          {historicalOrders.map((order) => (
            <OrderCard key={order._id} order={order} />
          ))}
        </div>
      )}

      {tab === "invited" && (
        <div>
          {signalsLoading && <p className="text-slate-400 text-sm">Loading...</p>}
          {!signalsLoading && signals?.length === 0 && (
            <div className="text-center py-16">
              <p className="text-slate-400 text-sm">No active signals right now</p>
              <p className="text-slate-300 text-xs mt-1">Check back soon for new signals</p>
            </div>
          )}
          {signals?.map((signal) => (
            <SignalCard
              key={signal._id}
              signal={signal}
              onFollow={() => followMutation.mutate(signal._id)}
              isPending={followMutation.isPending}
            />
          ))}
        </div>
      )}
    </div>
  );
}