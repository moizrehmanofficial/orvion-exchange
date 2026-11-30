"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { useLiveTickers, LiveTicker } from "@/hooks/useLiveTickers";
import { fmtPrice, fmtPct, fmtCompact, baseAsset } from "@/lib/format";
import { Header, Sheet, Icon, Tabs, Skeleton, EmptyState, ErrorState, CoinIcon } from "@/components/ui";

interface CoinPrice {
  coin: string;
  price: number | null;
  change24h: number | null;
}

const FAVORITES_KEY = "ox:favorites";

const TABS = [
  { key: "all", label: "All" },
  { key: "favorites", label: "Favorites" },
  { key: "gainers", label: "Gainers" },
  { key: "losers", label: "Losers" },
];

const readFavorites = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
  } catch {
    return [];
  }
};

/** Price cell that flashes green or red when the live price moves */
function LivePrice({ value, tick }: { value: number | null; tick: LiveTicker["tick"] }) {
  const [flash, setFlash] = useState("");
  const prev = useRef(value);

  useEffect(() => {
    if (value === null || prev.current === null || value === prev.current) {
      prev.current = value;
      return;
    }
    prev.current = value;
    setFlash(tick === "down" ? "flash-down" : "flash-up");
    const t = setTimeout(() => setFlash(""), 800);
    return () => clearTimeout(t);
  }, [value, tick]);

  return (
    <span className={`num text-[15px] font-semibold text-ink rounded px-1 -mx-1 ${flash}`}>
      {value ? fmtPrice(value) : "—"}
    </span>
  );
}

export default function QuotesPage() {
  const router = useRouter();
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    // localStorage only exists in the browser, so favorites load after mount
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFavorites(readFavorites());
  }, []);

  const { data: prices, isLoading, isError, refetch } = useQuery<CoinPrice[]>({
    queryKey: ["prices"],
    queryFn: async () => (await apiClient.get("/market/prices")).data,
    refetchInterval: 15000,
  });

  const symbols = useMemo(() => (prices || []).map((p) => p.coin), [prices]);
  const live = useLiveTickers(symbols);

  const toggleFavorite = (coin: string) => {
    const next = favorites.includes(coin) ? favorites.filter((c) => c !== coin) : [...favorites, coin];
    setFavorites(next);
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    } catch {
      // Private mode or storage full: favorites just won't persist
    }
  };

  const rows = useMemo(() => {
    const merged = (prices || []).map((p) => {
      const t = live[p.coin];
      return {
        coin: p.coin,
        price: t?.price ?? p.price,
        change: t?.change24h ?? p.change24h,
        volume: t?.quoteVolume ?? null,
        tick: t?.tick ?? null,
      };
    });
    const q = search.trim().toUpperCase();
    let list = q ? merged.filter((r) => r.coin.includes(q)) : merged;
    if (tab === "favorites") list = list.filter((r) => favorites.includes(r.coin));
    if (tab === "gainers") list = [...list].filter((r) => (r.change ?? 0) > 0).sort((a, b) => (b.change ?? 0) - (a.change ?? 0));
    if (tab === "losers") list = [...list].filter((r) => (r.change ?? 0) < 0).sort((a, b) => (a.change ?? 0) - (b.change ?? 0));
    return list;
  }, [prices, live, search, tab, favorites]);

  return (
    <div className="flex-1 flex flex-col bg-white">
      <Header title="Quotes">
        <div className="relative mt-1">
          <Icon name="search" size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search coin"
            aria-label="Search coin"
            className="w-full h-10 rounded-full bg-white pl-10 pr-4 text-[14px] text-ink placeholder:text-ink-3 outline-none"
          />
        </div>
      </Header>

      <Sheet className="px-0 pt-3">
        <Tabs tabs={TABS} active={tab} onChange={setTab} className="px-4" />

        <div className="grid grid-cols-[1fr_auto_88px] gap-3 px-4 pt-3 pb-2 text-[12px] text-ink-2">
          <span>Name / Vol</span>
          <span className="text-right">Last price</span>
          <span className="text-right">24h change</span>
        </div>

        {isLoading ? (
          <div className="px-4 space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-14 rounded-card" />
            ))}
          </div>
        ) : isError && !prices ? (
          <ErrorState message="Couldn't load prices" onRetry={() => refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            title={tab === "favorites" ? "No favorites yet" : "No results"}
            description={tab === "favorites" ? "Tap the star on any coin to add it here." : "Try a different search."}
          />
        ) : (
          <ul>
            {rows.map((r) => {
              const isUp = (r.change ?? 0) >= 0;
              const fav = favorites.includes(r.coin);
              return (
                <li key={r.coin} className="flex items-center active:bg-card">
                  <button
                    type="button"
                    onClick={() => toggleFavorite(r.coin)}
                    aria-label={fav ? `Remove ${r.coin} from favorites` : `Add ${r.coin} to favorites`}
                    aria-pressed={fav}
                    className={`pl-4 pr-1 h-16 flex items-center ${fav ? "text-warning" : "text-ink-3"}`}
                  >
                    <Icon name="star" size={18} filled={fav} />
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push(`/market/${r.coin}`)}
                    className="flex-1 grid grid-cols-[1fr_auto_88px] gap-3 items-center pr-4 pl-2 h-16 text-left"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <CoinIcon symbol={r.coin} size={28} />
                      <span className="min-w-0">
                        <span className="block text-[15px]">
                          <span className="font-bold text-ink">{baseAsset(r.coin)}</span>
                          <span className="text-ink-2 text-[12px]">/USDT</span>
                        </span>
                        <span className="block text-[11px] text-ink-2 num">
                          {r.volume !== null ? `Vol ${fmtCompact(r.volume)}` : "Vol —"}
                        </span>
                      </span>
                    </span>
                    <span className="text-right">
                      <LivePrice value={r.price} tick={r.tick} />
                    </span>
                    <span
                      className={`num h-8 rounded-field flex items-center justify-center text-[13px] font-semibold text-white ${
                        r.change === null ? "bg-ink-3" : isUp ? "bg-success" : "bg-danger"
                      }`}
                    >
                      {r.change === null ? "—" : fmtPct(r.change)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Sheet>
    </div>
  );
}
