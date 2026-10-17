"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { ArrowUpIcon, ArrowDownIcon, TransferIcon, BellIcon, UsersIcon, TrendUpIcon, TrendDownIcon } from "@/components/icons";
import BannerCarousel from "@/components/BannerCarousel";
import Sparkline from "@/components/Sparkline";
import Avatar from "@/components/Avatar";

interface Me {
  fullName: string;
  avatarKey?: string;
}

interface WalletData {
  fundingBalance: number;
  tradingBalance: number;
}

interface CoinPrice {
  coin: string;
  price: number | null;
  change24h: number | null;
}

interface ReferralInfo {
  levelLabel: string;
  nextLevelLabel: string | null;
  referralsToNextLevel: number;
  totalTeamSize: number;
}

export default function HomePage() {
  const router = useRouter();

  const { data: me } = useQuery<Me>({
    queryKey: ["me"],
    queryFn: async () => (await apiClient.get("/auth/me")).data,
  });

  const { data: wallet, isLoading } = useQuery<WalletData>({
    queryKey: ["wallet"],
    queryFn: async () => (await apiClient.get("/wallet")).data,
  });

  const { data: prices } = useQuery<CoinPrice[]>({
    queryKey: ["prices"],
    queryFn: async () => (await apiClient.get("/market/prices")).data,
    refetchInterval: 15000,
  });

  const { data: referral } = useQuery<ReferralInfo>({
    queryKey: ["referralInfo"],
    queryFn: async () => (await apiClient.get("/referral/me")).data,
  });

    const { data: unread } = useQuery<{ count: number }>({
    queryKey: ["unreadCount"],
    queryFn: async () => (await apiClient.get("/notification/unread-count")).data,
    refetchInterval: 15000,
  });

  const total = (wallet?.fundingBalance || 0) + (wallet?.tradingBalance || 0);

  return (
    <div className="p-4">
      <div className="flex justify-between items-center mb-5">
        <button
          type="button"
          onClick={() => router.push("/profile")}
          className="flex items-center gap-3 text-left"
          aria-label="Open profile"
        >
          <Avatar avatarKey={me?.avatarKey} size={44} fallbackLetter={me?.fullName?.[0] || "U"} />
          <div>
            <p className="text-slate-400 text-sm">Welcome back</p>
            <p className="font-semibold text-slate-900">{me?.fullName || "..."}</p>
          </div>
        </button>
        <button
          onClick={() => router.push("/notifications")}
          className="relative text-slate-500 bg-white p-2.5 rounded-full shadow-sm"
        >
          <BellIcon />
          {(unread?.count || 0) > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white" />
          )}
        </button>
      </div>

      <div className="bg-gradient-to-br from-blue-600 to-blue-500 text-white rounded-2xl p-5 mb-5">
        <p className="text-sm opacity-80">Total Balance</p>
        <p className="text-3xl font-bold mt-1">{isLoading ? "..." : `$${total.toFixed(2)}`}</p>

        <div className="flex gap-2 mt-5">
          <button
            onClick={() => router.push("/assets/deposit")}
            className="flex-1 flex items-center justify-center gap-1.5 bg-white/15 backdrop-blur rounded-xl py-2.5 text-sm font-medium"
          >
            <ArrowDownIcon /> Deposit
          </button>
          <button
            onClick={() => router.push("/assets/withdraw")}
            className="flex-1 flex items-center justify-center gap-1.5 bg-white/15 backdrop-blur rounded-xl py-2.5 text-sm font-medium"
          >
            <ArrowUpIcon /> Withdraw
          </button>
          <button
            onClick={() => router.push("/assets/transfer")}
            className="flex-1 flex items-center justify-center gap-1.5 bg-white/15 backdrop-blur rounded-xl py-2.5 text-sm font-medium"
          >
            <TransferIcon /> Transfer
          </button>
        </div>
      </div>

      <BannerCarousel />

      {referral && (
        <button
          onClick={() => router.push("/profile/referrals")}
          className="w-full bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-5 text-left"
        >
          <div className="flex justify-between items-center mb-2">
            <div className="flex items-center gap-2">
              <div className="text-blue-600">
                <UsersIcon />
              </div>
              <span className="font-semibold text-slate-800 text-sm">{referral.levelLabel}</span>
            </div>
            <span className="text-xs text-slate-400">{referral.totalTeamSize} team members</span>
          </div>
          {referral.nextLevelLabel ? (
            <p className="text-xs text-slate-400">
              {referral.referralsToNextLevel} more qualifying referral{referral.referralsToNextLevel === 1 ? "" : "s"} to reach{" "}
              <span className="text-blue-600 font-medium">{referral.nextLevelLabel}</span>
            </p>
          ) : (
            <p className="text-xs text-slate-400">You&apos;ve reached the highest level</p>
          )}
        </button>
      )}

      <div className="flex justify-between items-center mb-2">
        <h2 className="font-semibold text-slate-800">Markets</h2>
        <button onClick={() => router.push("/market")} className="text-blue-600 text-sm font-medium">
          View all
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-5">
        {prices?.map((p) => {
          const isUp = (p.change24h || 0) >= 0;
          return (
            <button
              key={p.coin}
              onClick={() => router.push(`/market/${p.coin}`)}
              className="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-100 text-left"
            >
              <div className="flex justify-between items-start mb-2">
                <span className="font-medium text-slate-800 text-sm">{p.coin.replace("USDT", "")}</span>
                {p.change24h !== null && (
                  <span
                    className={`flex items-center gap-0.5 text-[10px] font-medium ${
                      isUp ? "text-green-600" : "text-red-500"
                    }`}
                  >
                    {isUp ? <TrendUpIcon /> : <TrendDownIcon />}
                    {Math.abs(p.change24h).toFixed(2)}%
                  </span>
                )}
              </div>
              <div className="flex justify-between items-end">
                <p className="text-slate-900 font-semibold text-sm">
                  {p.price ? `$${p.price.toLocaleString()}` : "—"}
                </p>
                <Sparkline symbol={p.coin} isUp={isUp} />
              </div>
            </button>
          );
        })}
        {!prices && (
          <div className="col-span-2 bg-white rounded-2xl p-4 shadow-sm border border-slate-100 text-center">
            <p className="text-slate-400 text-sm">Loading prices...</p>
          </div>
        )}
      </div>

      <button
        onClick={() => router.push("/trade")}
        className="w-full bg-white rounded-2xl p-4 shadow-sm border border-slate-100 text-left flex justify-between items-center"
      >
        <div>
          <p className="font-medium text-slate-800 text-sm">Explore Copy Trading</p>
          <p className="text-xs text-slate-400">Follow active signals and start earning</p>
        </div>
        <span className="text-blue-600 text-sm font-medium">Go</span>
      </button>
    </div>
  );
}