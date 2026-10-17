"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { TrendUpIcon, TrendDownIcon } from "@/components/icons";

interface CoinPrice {
  coin: string;
  price: number | null;
  change24h: number | null;
}

export default function MarketPage() {
  const router = useRouter();

  const { data: prices, isLoading } = useQuery<CoinPrice[]>({
    queryKey: ["prices"],
    queryFn: async () => (await apiClient.get("/market/prices")).data,
    refetchInterval: 15000,
  });

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Market</h1>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        {isLoading && <div className="p-4 text-slate-400 text-sm">Loading prices...</div>}
        {prices?.map((p, i) => {
          const isUp = (p.change24h || 0) >= 0;
          return (
            <button
              key={p.coin}
              onClick={() => router.push(`/market/${p.coin}`)}
              className={`w-full flex justify-between items-center p-4 text-left ${
                i !== prices.length - 1 ? "border-b border-slate-100" : ""
              }`}
            >
              <div>
                <p className="font-medium text-slate-800">{p.coin.replace("USDT", "")}</p>
                <p className="text-xs text-slate-400">vs USDT</p>
              </div>
              <div className="text-right">
                <p className="text-slate-800 font-medium">
                  {p.price ? `$${p.price.toLocaleString()}` : "—"}
                </p>
                {p.change24h !== null && (
                  <span
                    className={`flex items-center justify-end gap-1 text-xs font-medium ${
                      isUp ? "text-green-600" : "text-red-500"
                    }`}
                  >
                    {isUp ? <TrendUpIcon /> : <TrendDownIcon />}
                    {Math.abs(p.change24h).toFixed(2)}%
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}