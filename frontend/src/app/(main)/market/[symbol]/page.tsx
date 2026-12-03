"use client";

import { useRouter, useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { useLiveTickers } from "@/hooks/useLiveTickers";
import { fmtPrice, fmtPct, fmtUsd, fmtCompact, baseAsset } from "@/lib/format";
import { Page, Button, Skeleton, CoinIcon, Icon } from "@/components/ui";
import ChartPanel from "@/components/trade/ChartPanel";

interface CoinPrice {
  coin: string;
  price: number | null;
  change24h: number | null;
}

export default function CoinDetailPage() {
  const router = useRouter();
  const params = useParams();
  const symbol = params.symbol as string;

  const { data: prices, isLoading } = useQuery<CoinPrice[]>({
    queryKey: ["prices"],
    queryFn: async () => (await apiClient.get("/market/prices")).data,
    refetchInterval: 15000,
  });

  const live = useLiveTickers([symbol])[symbol];
  const coinData = prices?.find((p) => p.coin === symbol);
  const price = live?.price ?? coinData?.price ?? null;
  const change = live?.change24h ?? coinData?.change24h ?? null;
  const isUp = (change || 0) >= 0;

  return (
    <Page title={`${baseAsset(symbol)}/USDT`} backHref="/market">
      <div className="flex items-center gap-3 mb-4">
        <CoinIcon symbol={symbol} size={40} />
        <div className="flex-1">
          {isLoading && !price ? (
            <Skeleton className="h-8 w-36" />
          ) : (
            <p className="num text-[26px] leading-8 font-bold text-ink">{price ? fmtPrice(price) : "—"}</p>
          )}
          <p className="num text-[12px] text-ink-2">{price ? `≈ ${fmtUsd(price)}` : ""}</p>
        </div>
        {change !== null && (
          <span
            className={`num h-8 px-3 rounded-field flex items-center gap-1 text-[13px] font-semibold text-white ${
              isUp ? "bg-success" : "bg-danger"
            }`}
          >
            <Icon name={isUp ? "trend-up" : "trend-down"} size={15} strokeWidth={2.2} />
            {fmtPct(change)}
          </span>
        )}
      </div>

      {live && (
        <div className="bg-card rounded-card px-4 py-3 mb-4 flex justify-between text-[12px]">
          <span className="text-ink-2">24h volume</span>
          <span className="num font-semibold text-ink">{fmtCompact(live.quoteVolume)} USDT</span>
        </div>
      )}

      {/* Same chart as the Trade page: timeframes, live candlesticks and the order book */}
      <div className="rounded-card overflow-hidden border border-line mb-5 bg-white">
        <ChartPanel symbol={symbol} orderBookClassName="px-3 pb-3" />
      </div>

      <Button onClick={() => router.push(`/trade?symbol=${symbol}`)}>
        <Icon name="trade" size={18} /> Go to trade
      </Button>
    </Page>
  );
}
