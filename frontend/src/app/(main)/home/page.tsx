"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import BannerCarousel from "@/components/BannerCarousel";
import Sparkline from "@/components/Sparkline";
import Avatar from "@/components/Avatar";
import { useLiveTickers } from "@/hooks/useLiveTickers";
import { fmtUsd, fmtPrice, fmtPct, baseAsset } from "@/lib/format";
import { Header, HeaderIconButton, Sheet, Icon, Skeleton, SectionTitle, CoinIcon, ErrorState } from "@/components/ui";

interface Me {
  fullName: string;
  username?: string;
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

interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  type: string;
}

const SYMBOLS = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "ADAUSDT"];

function QuickAction({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex-1 flex flex-col items-center gap-1.5 py-1 active:opacity-80">
      <span className="w-10 h-10 rounded-full bg-white/20 border border-white/25 flex items-center justify-center">
        <Icon name={icon} size={20} />
      </span>
      <span className="text-[12px] font-medium">{label}</span>
    </button>
  );
}

/** Speaker icon + one line of scrolling text built from the latest broadcasts */
function AnnouncementBar({ items, onOpen }: { items: NotificationItem[]; onOpen: () => void }) {
  if (items.length === 0) return null;
  const text = items.map((n) => `${n.title}: ${n.message}`).join("     •     ");
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full flex items-center gap-2.5 bg-card rounded-card h-10 px-3 mb-5 overflow-hidden"
      aria-label="Open announcements"
    >
      <Icon name="speaker" size={18} className="text-primary" />
      <span className="flex-1 overflow-hidden whitespace-nowrap text-[13px] text-ink">
        <span className="marquee-track">
          <span className="pr-16">{text}</span>
          <span className="pr-16" aria-hidden>
            {text}
          </span>
        </span>
      </span>
      <Icon name="chevron-right" size={16} className="text-ink-3" />
    </button>
  );
}

export default function HomePage() {
  const router = useRouter();

  const { data: me } = useQuery<Me>({
    queryKey: ["me"],
    queryFn: async () => (await apiClient.get("/auth/me")).data,
  });

  const { data: wallet, isLoading: walletLoading } = useQuery<WalletData>({
    queryKey: ["wallet"],
    queryFn: async () => (await apiClient.get("/wallet")).data,
  });

  const {
    data: prices,
    isLoading: pricesLoading,
    isError: pricesError,
    refetch: refetchPrices,
  } = useQuery<CoinPrice[]>({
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

  const { data: notifications } = useQuery<NotificationItem[]>({
    queryKey: ["notifications"],
    queryFn: async () => (await apiClient.get("/notification")).data,
  });

  const live = useLiveTickers(SYMBOLS);
  const announcements = (notifications || []).filter((n) => n.type === "broadcast").slice(0, 3);
  const total = (wallet?.fundingBalance || 0) + (wallet?.tradingBalance || 0);

  return (
    <div className="flex-1 flex flex-col bg-white">
      <Header
        left={
          <button
            type="button"
            onClick={() => router.push("/profile")}
            className="flex items-center gap-2.5 min-w-0 max-w-[220px] text-left"
            aria-label="Open profile"
          >
            <span className="rounded-full p-[2px] bg-white/40">
              <Avatar avatarKey={me?.avatarKey} size={34} fallbackLetter={me?.fullName?.[0] || "U"} />
            </span>
            <span className="text-[15px] font-semibold truncate">{me ? me.username || me.fullName : ""}</span>
          </button>
        }
        right={
          <HeaderIconButton
            icon="bell"
            label="Notifications"
            dot={(unread?.count || 0) > 0}
            onClick={() => router.push("/notifications")}
          />
        }
      >
        <div className="mt-2 rounded-card bg-white/15 border border-white/30 backdrop-blur-md p-4">
          <p className="text-[13px] text-white/80">Total balance (USDT)</p>
          {walletLoading ? (
            <Skeleton className="h-9 w-40 mt-1 bg-white/25" />
          ) : (
            <p className="num text-[30px] leading-9 font-bold mt-0.5">{fmtUsd(total)}</p>
          )}
          <div className="flex mt-4 -mx-1">
            <QuickAction icon="deposit" label="Deposit" onClick={() => router.push("/assets/deposit")} />
            <QuickAction icon="withdraw" label="Withdraw" onClick={() => router.push("/assets/withdraw")} />
            <QuickAction icon="transfer" label="Transfer" onClick={() => router.push("/assets/transfer")} />
          </div>
        </div>
      </Header>

      <Sheet>
        <BannerCarousel />

        <AnnouncementBar items={announcements} onOpen={() => router.push("/notifications")} />

        {referral && (
          <button
            type="button"
            onClick={() => router.push("/profile/referrals")}
            className="w-full flex items-center gap-3 bg-card rounded-card p-3.5 mb-6 text-left"
          >
            <span className="w-10 h-10 rounded-[10px] bg-primary-tint text-primary flex items-center justify-center">
              <Icon name="users" size={20} />
            </span>
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-2">
                <span className="text-[15px] font-semibold text-ink">{referral.levelLabel}</span>
                <span className="text-[12px] text-ink-2 num">{referral.totalTeamSize} team members</span>
              </span>
              <span className="block text-[12px] text-ink-2 truncate mt-0.5">
                {referral.nextLevelLabel
                  ? `${referral.referralsToNextLevel} more qualifying referral${referral.referralsToNextLevel === 1 ? "" : "s"} to reach ${referral.nextLevelLabel}`
                  : "You've reached the highest level"}
              </span>
            </span>
            <Icon name="chevron-right" size={18} className="text-ink-3" />
          </button>
        )}

        <SectionTitle
          right={
            <button type="button" onClick={() => router.push("/market")} className="text-[13px] font-medium text-primary pb-1.5">
              View all
            </button>
          }
        >
          Markets
        </SectionTitle>

        {pricesError && !prices ? (
          <ErrorState message="Couldn't load prices" onRetry={() => refetchPrices()} />
        ) : (
          <div className="grid grid-cols-2 gap-3 mb-6">
            {pricesLoading &&
              Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-[118px] rounded-card" />)}
            {prices?.map((p) => {
              const t = live[p.coin];
              const price = t?.price ?? p.price;
              const change = t?.change24h ?? p.change24h;
              const isUp = (change || 0) >= 0;
              return (
                <button
                  key={p.coin}
                  type="button"
                  onClick={() => router.push(`/trade?symbol=${p.coin}`)}
                  className="bg-card rounded-card p-3 text-left active:brightness-[0.98]"
                >
                  <div className="flex items-center gap-2">
                    <CoinIcon symbol={p.coin} size={24} />
                    <span className="text-[13px] font-semibold text-ink">{baseAsset(p.coin)}</span>
                    <span className="text-[11px] text-ink-2">/USDT</span>
                    {change !== null && change !== undefined && (
                      <span className={`ml-auto text-[11px] font-semibold num ${isUp ? "text-success" : "text-danger"}`}>
                        {fmtPct(change)}
                      </span>
                    )}
                  </div>
                  <p className="num text-[17px] font-bold text-ink mt-2 leading-6">{price ? fmtPrice(price) : "—"}</p>
                  <p className="num text-[11px] text-ink-2">{price ? `≈ ${fmtUsd(price)}` : " "}</p>
                  <div className="mt-1.5">
                    <Sparkline symbol={p.coin} isUp={isUp} height={30} />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={() => router.push("/trade")}
          className="w-full flex items-center gap-3 rounded-card p-4 text-left bg-gradient-to-r from-primary-tint to-white border border-primary/15"
        >
          <span className="w-10 h-10 rounded-[10px] bg-primary text-white flex items-center justify-center">
            <Icon name="signal" size={20} />
          </span>
          <span className="flex-1">
            <span className="block text-[15px] font-semibold text-ink">Copy trading</span>
            <span className="block text-[12px] text-ink-2">Follow active signals from the Trade tab</span>
          </span>
          <Icon name="chevron-right" size={18} className="text-primary" />
        </button>
      </Sheet>
    </div>
  );
}
