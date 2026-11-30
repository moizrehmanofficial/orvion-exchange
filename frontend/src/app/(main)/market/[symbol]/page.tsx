"use client";

import { useRouter, useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { BackIcon, TrendUpIcon, TrendDownIcon } from "@/components/icons";

interface CoinPrice {
  coin: string;
  price: number | null;
  change24h: number | null;
}

export default function CoinDetailPage() {
  const router = useRouter();
  const params = useParams();
  const symbol = params.symbol as string;

  const { data: prices } = useQuery<CoinPrice[]>({
    queryKey: ["prices"],
    queryFn: async () => (await apiClient.get("/market/prices")).data,
    refetchInterval: 15000,
  });

  const coinData = prices?.find((p) => p.coin === symbol);
  const isUp = (coinData?.change24h || 0) >= 0;

  // The TradingView widget needs a format like "BINANCE:BTCUSDT"
  const tradingViewSymbol = `BINANCE:${symbol}`;
  const widgetUrl = `https://s.tradingview.com/widgetembed/?symbol=${tradingViewSymbol}&interval=15&theme=light&style=1&locale=en&hide_top_toolbar=0&hide_legend=0&save_image=0`;

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => router.back()} className="text-slate-600">
          <BackIcon />
        </button>
        <h1 className="text-lg font-semibold">{symbol.replace("USDT", "")} / USDT</h1>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-4">
        <p className="text-2xl font-bold text-slate-900">
          {coinData?.price ? `$${coinData.price.toLocaleString()}` : "—"}
        </p>
        {coinData?.change24h !== null && coinData?.change24h !== undefined && (
          <span
            className={`flex items-center gap-1 text-sm font-medium mt-1 ${
              isUp ? "text-green-600" : "text-red-500"
            }`}
          >
            {isUp ? <TrendUpIcon /> : <TrendDownIcon />}
            {Math.abs(coinData.change24h).toFixed(2)}% (24h)
          </span>
        )}
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden mb-4">
        <iframe
          src={widgetUrl}
          className="w-full"
          style={{ height: "420px", border: "none" }}
          title={`${symbol} chart`}
        />
      </div>

      <p className="text-xs text-slate-400 text-center">
        Chart data provided by TradingView
      </p>
    </div>
  );
}