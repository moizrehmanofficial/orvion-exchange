"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { apiErrorMessage } from "@/lib/apiError";
import { useLiveTickers } from "@/hooks/useLiveTickers";
import { fmtPrice, fmtPct, fmtUsd, fmtDateTime, baseAsset } from "@/lib/format";
import CandlestickChart, { TIMEFRAMES } from "@/components/trade/CandlestickChart";
import OrderBook from "@/components/trade/OrderBook";
import {
  Icon,
  Button,
  ConfirmDialog,
  BottomSheet,
  InfoRow,
  DirectionBadge,
  StatusPill,
  ListState,
  CoinIcon,
  Select,
  toast,
} from "@/components/ui";

const COINS = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "ADAUSDT"];
// Manual Long/Short trading needs this much in the trading wallet (the engine is not built yet)
const SELF_TRADE_MIN_BALANCE = 5000;
// Same numbers the backend uses when a signal is followed (shown as estimates)
const MARGIN_PERCENT = 0.01;
const ESTIMATED_ROI = 0.68;
const PAGE_SIZE = 10;

interface Signal {
  _id: string;
  title: string;
  coin: string;
  direction: "buy" | "sell";
  durationMinutes: number;
  followerCount: number;
  visibleUntil?: string;
  createdAt?: string;
}

interface Order {
  _id: string;
  signalId?: string;
  coin: string;
  direction: "buy" | "sell";
  marginAmount: number;
  profitAmount: number;
  entryPrice: number;
  exitPrice?: number;
  expiresAt: string;
  status: "active" | "completed" | "cancelled";
  openedAt: string;
  closedAt?: string;
}

/** Re-renders every second */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

const formatLeft = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
};

// ─── Full-screen chart ───────────────────────────────────
function FullscreenChart({ symbol, onClose }: { symbol: string; onClose: () => void }) {
  const [timeframe, setTimeframe] = useState("15m");

  return (
    <div className="fixed inset-0 z-[60] flex justify-center bg-black/40">
      <div className="w-full max-w-[480px] bg-white flex flex-col animate-fade-in">
        <div className="flex items-center gap-2 px-2 h-14 border-b border-line shrink-0 pt-[env(safe-area-inset-top)]">
          <button type="button" onClick={onClose} aria-label="Close chart" className="w-10 h-10 flex items-center justify-center text-ink">
            <Icon name="back" size={24} />
          </button>
          <h2 className="text-[17px] font-semibold text-ink">{baseAsset(symbol)}/USDT</h2>
        </div>
        <div className="flex gap-1 px-3 py-2 shrink-0">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.interval}
              type="button"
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
          <CandlestickChart symbol={symbol} timeframe={timeframe} height={300} />
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          <OrderBook symbol={symbol} />
        </div>
      </div>
    </div>
  );
}

// ─── Signal card (copy trading) ──────────────────────────
function SignalCard({
  signal,
  following,
  now,
  onFollow,
}: {
  signal: Signal;
  following: boolean;
  now: number;
  onFollow: () => void;
}) {
  const left = signal.visibleUntil ? new Date(signal.visibleUntil).getTime() - now : null;

  return (
    <div className="bg-white border border-line rounded-card p-4 mb-3">
      <div className="flex items-start gap-3 mb-3">
        <CoinIcon symbol={signal.coin} size={36} />
        <div className="flex-1 min-w-0">
          <p className="text-[15px] font-semibold text-ink truncate">{signal.title}</p>
          <p className="text-[12px] text-ink-2">
            {baseAsset(signal.coin)}/USDT
            {signal.createdAt && <span className="num"> · {fmtDateTime(signal.createdAt)}</span>}
          </p>
        </div>
        <DirectionBadge direction={signal.direction} />
      </div>

      <div className="bg-card rounded-field px-3 py-1.5 mb-3">
        <InfoRow label="Duration" value={`${signal.durationMinutes} min`} />
        <InfoRow label="Estimated ROI" value={`${ESTIMATED_ROI * 100}%`} valueClassName="text-success" />
        <InfoRow label="Followers" value={signal.followerCount.toLocaleString("en-US")} />
        {left !== null && (
          <InfoRow
            label="Closes in"
            value={left > 0 ? formatLeft(left) : "Closed"}
            valueClassName={left > 0 && left < 60_000 ? "text-danger" : "text-ink"}
          />
        )}
      </div>

      {following ? (
        <Button
          variant="secondary"
          onClick={() => toast.info("You already followed this signal")}
          className="text-ink-2!"
          aria-disabled
        >
          <Icon name="check" size={18} /> Following
        </Button>
      ) : (
        <Button onClick={onFollow}>Follow</Button>
      )}
    </div>
  );
}

// ─── Active order with a countdown ring ──────────────────
function CountdownRing({ progress, label }: { progress: number; label: string }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative w-[56px] h-[56px] shrink-0">
      <svg width="56" height="56" viewBox="0 0 56 56" className="-rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" stroke="#E9ECF1" strokeWidth="4" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke="#1677FF"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - progress)}
          style={{ transition: "stroke-dashoffset 1s linear" }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center num text-[11px] font-semibold text-ink">{label}</span>
    </div>
  );
}

function ActiveOrderCard({ order, now, livePrice }: { order: Order; now: number; livePrice?: number }) {
  const start = new Date(order.openedAt).getTime();
  const end = new Date(order.expiresAt).getTime();
  const left = end - now;
  const progress = Math.min(1, Math.max(0, (now - start) / Math.max(1, end - start)));

  return (
    <div className="bg-white border border-line rounded-card p-4 mb-3">
      <div className="flex items-center gap-3 mb-3">
        <CountdownRing progress={progress} label={left > 0 ? formatLeft(left) : "..."} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-semibold text-ink">{baseAsset(order.coin)}/USDT</span>
            <DirectionBadge direction={order.direction} />
          </div>
          <p className="text-[12px] text-ink-2 mt-0.5">{left > 0 ? "Closes automatically" : "Completing..."}</p>
        </div>
      </div>
      <div className="bg-card rounded-field px-3 py-1.5">
        <InfoRow label="Margin" value={fmtUsd(order.marginAmount ?? 0)} />
        <InfoRow label="Entry price" value={fmtPrice(order.entryPrice ?? 0)} />
        <InfoRow label="Current price" value={livePrice ? fmtPrice(livePrice) : "—"} />
        <InfoRow label="Estimated profit" value={`+${fmtUsd(order.profitAmount ?? 0)}`} valueClassName="text-success" />
      </div>
    </div>
  );
}

// ─── Settled order (History) ─────────────────────────────
function HistoryCard({ order }: { order: Order }) {
  const profit = order.profitAmount ?? 0;
  const rate = order.marginAmount ? (profit / order.marginAmount) * 100 : 0;
  const completed = order.status === "completed";
  const tone = profit >= 0 ? "text-success" : "text-danger";

  return (
    <div className="bg-white border border-line rounded-card p-4 mb-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <CoinIcon symbol={order.coin} size={24} />
          <span className="text-[15px] font-semibold text-ink">{baseAsset(order.coin)}/USDT</span>
          <DirectionBadge direction={order.direction} />
        </div>
        {completed ? (
          <StatusPill tone="success">Completed</StatusPill>
        ) : (
          <StatusPill tone="neutral">Cancelled</StatusPill>
        )}
      </div>
      <InfoRow
        label="Time period"
        value={`${fmtDateTime(order.openedAt)} – ${order.closedAt ? fmtDateTime(order.closedAt).slice(-5) : "—"}`}
      />
      {completed && (
        <>
          <InfoRow label="Profit and loss" value={`${profit >= 0 ? "+" : ""}${fmtUsd(profit)}`} valueClassName={tone} bold />
          <InfoRow label="Return rate" value={fmtPct(rate)} valueClassName={tone} />
        </>
      )}
      <InfoRow label="Order amount" value={fmtUsd(order.marginAmount ?? 0)} />
      <InfoRow label="Opening price" value={fmtPrice(order.entryPrice ?? 0)} />
      {order.exitPrice !== undefined && order.exitPrice !== null && (
        <InfoRow label="Settlement price" value={fmtPrice(order.exitPrice)} />
      )}
      <InfoRow label="Source" value="Copy" />
    </div>
  );
}

const RANGES = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "all", label: "All time" },
];

function HistoryList({ orders }: { orders: Order[] }) {
  const [range, setRange] = useState("7");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const sentinel = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    if (range === "all") return orders;
    // The range is picked by the user, so "now" is read when it changes, not on every render
    // eslint-disable-next-line react-hooks/purity
    const since = Date.now() - parseInt(range) * 86_400_000;
    return orders.filter((o) => new Date(o.closedAt || o.openedAt).getTime() >= since);
  }, [orders, range]);

  // Infinite scroll: show the next page when the bottom marker comes into view
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) setVisible((v) => v + PAGE_SIZE);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [filtered.length]);

  return (
    <>
      <div className="mb-3">
        <Select
          value={range}
          onChange={(v) => {
            setRange(v);
            setVisible(PAGE_SIZE);
          }}
          options={RANGES}
          title="Date range"
          leftIcon={<Icon name="clock" size={18} />}
        />
      </div>
      {filtered.length === 0 ? (
        <ListState isLoading={false} isEmpty empty={{ title: "No orders yet", description: "Settled orders in this period appear here." }}>
          {null}
        </ListState>
      ) : (
        <>
          {filtered.slice(0, visible).map((o) => (
            <HistoryCard key={o._id} order={o} />
          ))}
          {visible < filtered.length && <div ref={sentinel} className="h-8" aria-hidden />}
        </>
      )}
    </>
  );
}

// ─── Chart launcher (opens the full-screen chart) ───────
function CandlestickIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <line x1="6" y1="3" x2="6" y2="21" stroke="#22b573" strokeWidth="1.5" />
      <rect x="4" y="8" width="4" height="7" rx="0.5" fill="#22b573" />
      <line x1="12" y1="2" x2="12" y2="14" stroke="#f04a4a" strokeWidth="1.5" />
      <rect x="10" y="5" width="4" height="6" rx="0.5" fill="#f04a4a" />
      <line x1="18" y1="6" x2="18" y2="22" stroke="#22b573" strokeWidth="1.5" />
      <rect x="16" y="11" width="4" height="8" rx="0.5" fill="#22b573" />
    </svg>
  );
}

function ChartLauncher({ symbol, onOpen }: { symbol: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full flex items-center justify-between bg-white border border-line rounded-card px-4 py-3.5 mb-3 active:bg-card"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-card rounded-field flex items-center justify-center">
          <CandlestickIcon />
        </div>
        <div className="text-left">
          <p className="text-[14px] font-semibold text-ink">{baseAsset(symbol)}/USDT Chart</p>
          <p className="text-[12px] text-ink-2">Tap to view live candlestick chart</p>
        </div>
      </div>
      <Icon name="chevron-right" size={20} className="text-ink-3" />
    </button>
  );
}

// ─── Long/Short panel (needs $5,000 in the trading wallet) ─
const DURATIONS = [
  { label: "60s", seconds: 60 },
  { label: "120s", seconds: 120 },
  { label: "300s", seconds: 300 },
];
const PRESETS = [1, 25, 50, 75, 100];
const SMALL_FIELD =
  "w-full h-9 rounded-field bg-card border border-transparent px-2.5 text-[12px] text-ink outline-none focus:border-primary focus:bg-white";

function TradePanel({ tradingBalance, now }: { tradingBalance: number; now: number }) {
  const [direction, setDirection] = useState<"long" | "short">("long");
  const [durationIndex, setDurationIndex] = useState(0);
  const [percent, setPercent] = useState(0);
  const [notice, setNotice] = useState<null | "locked" | "soon">(null);

  const quantity = (tradingBalance * percent) / 100;
  const end = now + DURATIONS[durationIndex].seconds * 1000;
  const hhmm = (t: number) => new Date(t).toTimeString().slice(0, 5);

  const onQuantity = (val: string) => {
    const num = parseFloat(val) || 0;
    const next = tradingBalance > 0 ? Math.min(100, Math.max(0, (num / tradingBalance) * 100)) : 0;
    setPercent(Math.round(next));
  };

  // The manual trading engine is not built yet, so the button explains instead of doing nothing
  const onTrade = () => setNotice(tradingBalance < SELF_TRADE_MIN_BALANCE ? "locked" : "soon");

  const isLong = direction === "long";

  return (
    <div className="bg-white border border-line rounded-card p-3 h-full">
      <div className="flex rounded-field overflow-hidden mb-3 h-9">
        <button
          type="button"
          onClick={() => setDirection("long")}
          className={`flex-1 text-[13px] font-semibold ${isLong ? "bg-success text-white" : "bg-success-tint text-success"}`}
        >
          Long
        </button>
        <button
          type="button"
          onClick={() => setDirection("short")}
          className={`flex-1 text-[13px] font-semibold ${!isLong ? "bg-danger text-white" : "bg-danger-tint text-danger"}`}
        >
          Short
        </button>
      </div>

      <label className="text-[11px] font-medium text-ink-2 mb-1 block">Duration</label>
      <select
        value={durationIndex}
        onChange={(e) => setDurationIndex(parseInt(e.target.value))}
        className={`${SMALL_FIELD} mb-2.5`}
      >
        {DURATIONS.map((d, i) => (
          <option key={d.label} value={i}>
            {d.label}
          </option>
        ))}
      </select>

      <label className="text-[11px] font-medium text-ink-2 mb-1 block">Time Range</label>
      <div className={`${SMALL_FIELD} flex items-center num mb-2.5`}>
        {hhmm(now)} - {hhmm(end)}
      </div>

      <div className="flex justify-between items-center mb-1">
        <label className="text-[11px] font-medium text-ink-2">Quantity</label>
        <span className="num text-[11px] text-ink-2">{percent}%</span>
      </div>
      <input
        type="number"
        inputMode="decimal"
        min={0}
        max={tradingBalance}
        value={quantity.toFixed(2)}
        onChange={(e) => onQuantity(e.target.value)}
        className={`${SMALL_FIELD} num mb-2`}
      />

      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={percent}
        onChange={(e) => setPercent(parseInt(e.target.value))}
        className="w-full mb-1.5 accent-primary"
        aria-label="Quantity percent"
      />
      <div className="flex justify-between gap-1 mb-3">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPercent(p)}
            className={`flex-1 num text-[9px] py-0.5 rounded font-medium ${
              percent === p ? "bg-primary text-white" : "bg-card text-ink-2"
            }`}
          >
            {p}%
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={onTrade}
        className={`w-full h-11 rounded-field text-white text-[15px] font-semibold mb-2 ${
          isLong ? "bg-success active:opacity-90" : "bg-danger active:opacity-90"
        }`}
      >
        {direction.toUpperCase()}
      </button>

      <p className="text-[10px] text-ink-2 flex items-center gap-1">
        <Icon name="swap" size={12} /> Available: <span className="num">{fmtUsd(tradingBalance)}</span>
      </p>

      <ConfirmDialog
        open={notice !== null}
        onClose={() => setNotice(null)}
        onConfirm={() => setNotice(null)}
        hideCancel
        confirmLabel="Got it"
        icon="shield"
        tone="warning"
        title={notice === "locked" ? "Self-Trading Unavailable" : "Coming Soon"}
        message={
          notice === "locked"
            ? `Minimum ${fmtUsd(SELF_TRADE_MIN_BALANCE)} Trading Wallet balance is required for self-trading. Your current balance is ${fmtUsd(tradingBalance)}.`
            : 'Self-trading is coming soon! For now, follow one of our signals from the "Invited Me" tab to start earning.'
        }
      />
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────
const TABS = [
  { key: "orders", label: "Orders" },
  { key: "history", label: "Historical Orders" },
  { key: "invited", label: "Invited Me" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

function TradePageContent() {
  const searchParams = useSearchParams();
  const initial = searchParams.get("symbol")?.toUpperCase();
  const [symbol, setSymbol] = useState(initial && COINS.includes(initial) ? initial : "BTCUSDT");
  const [tab, setTab] = useState<TabKey>("orders");
  const [chartOpen, setChartOpen] = useState(false);
  const [pairOpen, setPairOpen] = useState(false);
  const [confirmSignal, setConfirmSignal] = useState<Signal | null>(null);
  const queryClient = useQueryClient();
  const now = useNow();

  const { data: wallet } = useQuery<{ tradingBalance: number }>({
    queryKey: ["wallet"],
    queryFn: async () => (await apiClient.get("/wallet")).data,
  });

  const signalsQuery = useQuery<Signal[]>({
    queryKey: ["signals"],
    queryFn: async () => (await apiClient.get("/trade/signals")).data,
    refetchInterval: 10000,
  });

  const ordersQuery = useQuery<Order[]>({
    queryKey: ["orders"],
    queryFn: async () => (await apiClient.get("/trade/orders")).data,
    refetchInterval: 5000,
  });

  const followMutation = useMutation({
    mutationFn: (signalId: string) => apiClient.post("/trade/follow", { signalId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      setConfirmSignal(null);
      toast.success("Signal followed");
      setTab("orders");
    },
    onError: (err) => {
      setConfirmSignal(null);
      toast.error(apiErrorMessage(err, "Something went wrong"));
    },
  });

  const orders = ordersQuery.data || [];
  const activeOrders = orders.filter((o) => o.status === "active");
  const historicalOrders = orders.filter((o) => o.status !== "active");
  const followedIds = new Set(orders.map((o) => o.signalId).filter(Boolean));

  // Live prices for the open orders (the hook keys on the joined list, so it does not reconnect needlessly)
  const liveSymbols = Array.from(new Set(activeOrders.map((o) => o.coin))).sort();
  const live = useLiveTickers(liveSymbols);

  const tradingBalance = wallet?.tradingBalance || 0;
  const estMargin = tradingBalance * MARGIN_PERCENT;

  return (
    <div className="flex-1 flex flex-col bg-page">
      <main className="flex-1 px-3 pt-[calc(env(safe-area-inset-top)+12px)] pb-8">
        {/* Pair selector */}
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={() => setPairOpen(true)}
            className="flex items-center gap-1.5 h-9 text-[17px] font-semibold text-ink"
            aria-label="Change trading pair"
          >
            <CoinIcon symbol={symbol} size={24} />
            {baseAsset(symbol)}/USDT
            <Icon name="chevron-down" size={18} />
          </button>
        </div>

        <ChartLauncher symbol={symbol} onOpen={() => setChartOpen(true)} />

        {/* Long/Short form on the left, live order book on the right */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          <TradePanel tradingBalance={tradingBalance} now={now} />
          <OrderBook symbol={symbol} rows={8} className="bg-white border border-line rounded-card py-3 h-full" />
        </div>

        {/* Orders / Historical Orders / Invited Me */}
        <div className="flex bg-card rounded-card p-1 mb-4" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 h-9 rounded-field text-[12px] font-medium transition ${
                tab === t.key ? "bg-white shadow-sm text-primary" : "text-ink-2"
              }`}
            >
              {t.label}
              {t.key === "orders" && activeOrders.length > 0 && <span className="num"> ({activeOrders.length})</span>}
            </button>
          ))}
        </div>

        {tab === "orders" && (
          <ListState
            isLoading={ordersQuery.isLoading}
            isError={ordersQuery.isError && !ordersQuery.data}
            onRetry={() => ordersQuery.refetch()}
            isEmpty={activeOrders.length === 0}
            empty={{ title: "No active orders", description: "Follow a signal from Invited Me to open an order." }}
          >
            {activeOrders.map((o) => (
              <ActiveOrderCard key={o._id} order={o} now={now} livePrice={live[o.coin]?.price} />
            ))}
          </ListState>
        )}

        {tab === "history" && (
          <ListState
            isLoading={ordersQuery.isLoading}
            isError={ordersQuery.isError && !ordersQuery.data}
            onRetry={() => ordersQuery.refetch()}
            isEmpty={false}
            empty={{ title: "No orders yet" }}
          >
            <HistoryList orders={historicalOrders} />
          </ListState>
        )}

        {tab === "invited" && (
          <ListState
            isLoading={signalsQuery.isLoading}
            isError={signalsQuery.isError && !signalsQuery.data}
            onRetry={() => signalsQuery.refetch()}
            isEmpty={(signalsQuery.data || []).length === 0}
            empty={{ title: "No active signals right now", description: "Check back soon for new signals." }}
          >
            {signalsQuery.data?.map((s) => (
              <SignalCard
                key={s._id}
                signal={s}
                now={now}
                following={followedIds.has(s._id)}
                onFollow={() => setConfirmSignal(s)}
              />
            ))}
          </ListState>
        )}
      </main>

      {/* Pair picker */}
      <BottomSheet open={pairOpen} onClose={() => setPairOpen(false)} title="Select pair">
        <ul className="-mx-1">
          {COINS.map((c) => (
            <li key={c}>
              <button
                type="button"
                onClick={() => {
                  setSymbol(c);
                  setPairOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-3 rounded-card ${c === symbol ? "bg-primary-tint" : "active:bg-card"}`}
              >
                <CoinIcon symbol={c} size={28} />
                <span className={`flex-1 text-left text-[15px] ${c === symbol ? "text-primary font-semibold" : "text-ink"}`}>
                  {baseAsset(c)}/USDT
                </span>
                {c === symbol && <Icon name="check" size={20} className="text-primary" />}
              </button>
            </li>
          ))}
        </ul>
      </BottomSheet>

      {/* Follow confirmation */}
      <BottomSheet open={!!confirmSignal} onClose={() => setConfirmSignal(null)} title="Follow signal">
        {confirmSignal && (
          <>
            <div className="flex items-center gap-3 mb-4">
              <CoinIcon symbol={confirmSignal.coin} size={36} />
              <div className="flex-1">
                <p className="text-[15px] font-semibold text-ink">{confirmSignal.title}</p>
                <p className="text-[12px] text-ink-2">{baseAsset(confirmSignal.coin)}/USDT</p>
              </div>
              <DirectionBadge direction={confirmSignal.direction} />
            </div>
            <div className="bg-card rounded-card px-4 py-2 mb-4">
              <InfoRow label="Duration" value={`${confirmSignal.durationMinutes} min`} />
              <InfoRow label="Margin (1% of trading wallet)" value={`≈ ${fmtUsd(estMargin)}`} />
              <InfoRow label="Estimated ROI" value={`${ESTIMATED_ROI * 100}%`} />
              <InfoRow
                label="Estimated profit"
                value={`≈ +${fmtUsd(estMargin * ESTIMATED_ROI)}`}
                valueClassName="text-success"
                bold
              />
            </div>
            <p className="text-[12px] text-ink-2 mb-4">
              You can follow each signal once. The order closes automatically when the duration ends.
            </p>
            <Button loading={followMutation.isPending} onClick={() => followMutation.mutate(confirmSignal._id)}>
              Confirm
            </Button>
          </>
        )}
      </BottomSheet>

      {chartOpen && <FullscreenChart symbol={symbol} onClose={() => setChartOpen(false)} />}
    </div>
  );
}

export default function TradePage() {
  return (
    <Suspense fallback={null}>
      <TradePageContent />
    </Suspense>
  );
}
