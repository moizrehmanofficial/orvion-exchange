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
  Header,
  HeaderIconButton,
  Sheet,
  Icon,
  Tabs,
  Button,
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
    <div className="bg-card rounded-card p-4 mb-3">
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

      <div className="bg-white rounded-field px-3 py-1.5 mb-3">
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
    <div className="bg-card rounded-card p-4 mb-3">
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
      <div className="bg-white rounded-field px-3 py-1.5">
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
    <div className="bg-card rounded-card p-4 mb-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <DirectionBadge direction={order.direction} />
          <span className="text-[15px] font-semibold text-ink">{baseAsset(order.coin)}/USDT</span>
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

// ─── Page ────────────────────────────────────────────────
function TradePageContent() {
  const searchParams = useSearchParams();
  const initial = searchParams.get("symbol")?.toUpperCase();
  const [symbol, setSymbol] = useState(initial && COINS.includes(initial) ? initial : "BTCUSDT");
  const [tab, setTab] = useState<"copy" | "orders" | "history">("copy");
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

  // The hook keys on the joined list, so a new array with the same coins does not reconnect
  const liveSymbols = Array.from(new Set([symbol, ...activeOrders.map((o) => o.coin)])).sort();
  const live = useLiveTickers(liveSymbols);

  // Until the live stream connects (or if it is blocked), show the API price
  const { data: prices } = useQuery<{ coin: string; price: number | null; change24h: number | null }[]>({
    queryKey: ["prices"],
    queryFn: async () => (await apiClient.get("/market/prices")).data,
    refetchInterval: 15000,
  });
  const apiPrice = prices?.find((p) => p.coin === symbol);
  const current =
    live[symbol] ??
    (apiPrice?.price ? { price: apiPrice.price, change24h: apiPrice.change24h ?? 0 } : undefined);

  const tradingBalance = wallet?.tradingBalance || 0;
  const estMargin = tradingBalance * MARGIN_PERCENT;

  return (
    <div className="flex-1 flex flex-col bg-white">
      <Header
        left={
          <button
            type="button"
            onClick={() => setPairOpen(true)}
            className="flex items-center gap-1.5 h-10 text-[17px] font-semibold"
            aria-label="Change trading pair"
          >
            {symbol}
            <Icon name="chevron-down" size={18} />
          </button>
        }
        right={<HeaderIconButton icon="chart" label="Open chart" onClick={() => setChartOpen(true)} />}
      >
        <div className="flex items-end justify-between mt-1">
          <div>
            <p className="num text-[28px] leading-8 font-bold">{current ? fmtPrice(current.price) : "—"}</p>
            <p className="num text-[12px] text-white/80 mt-0.5">{current ? `≈ ${fmtUsd(current.price)}` : "Connecting..."}</p>
          </div>
          {current && (
            <span
              className={`num h-7 px-2.5 rounded-field text-[13px] font-semibold flex items-center ${
                current.change24h >= 0 ? "bg-success" : "bg-danger"
              }`}
            >
              {fmtPct(current.change24h)}
            </span>
          )}
        </div>
      </Header>

      <Sheet>
        <OrderBook symbol={symbol} />

        <div className="flex items-center justify-between text-[12px] mt-3 mb-5 px-1">
          <span className="text-ink-2">Trading wallet</span>
          <span className="num font-semibold text-ink">{fmtUsd(tradingBalance)} USDT</span>
        </div>

        <Tabs
          tabs={[
            { key: "copy", label: "Copy trading" },
            { key: "orders", label: "Orders", count: activeOrders.length },
            { key: "history", label: "History" },
          ]}
          active={tab}
          onChange={(k) => setTab(k as typeof tab)}
          className="mb-4"
        />

        {tab === "copy" && (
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

        {tab === "orders" && (
          <ListState
            isLoading={ordersQuery.isLoading}
            isError={ordersQuery.isError && !ordersQuery.data}
            onRetry={() => ordersQuery.refetch()}
            isEmpty={activeOrders.length === 0}
            empty={{ title: "No active orders", description: "Follow a signal to open an order." }}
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
      </Sheet>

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
