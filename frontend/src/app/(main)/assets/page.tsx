"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { fmtAmount, fmtUsd } from "@/lib/format";
import PullToRefresh from "@/components/ui/PullToRefresh";
import {
  Header,
  Sheet,
  Icon,
  SectionTitle,
  SegmentedTabs,
  Skeleton,
  CoinIcon,
  Notice,
  MenuGroup,
  MenuItem,
  ErrorState,
} from "@/components/ui";

interface WalletData {
  fundingBalance: number;
  tradingBalance: number;
  pendingVolumeRemaining: number;
}

interface Withdrawal {
  amount: number;
  status: string;
}

const HIDE_KEY = "ox:hideBalance";

function ActionTile({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-2 active:opacity-80">
      <span className="w-14 h-14 rounded-card bg-card text-ink flex items-center justify-center">
        <Icon name={icon} size={24} />
      </span>
      <span className="text-[13px] font-medium text-ink">{label}</span>
    </button>
  );
}

export default function AssetsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [wallet, setWallet] = useState<"funding" | "trading">("funding");
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHidden(localStorage.getItem(HIDE_KEY) === "1");
  }, []);

  const toggleHidden = () => {
    const next = !hidden;
    setHidden(next);
    try {
      localStorage.setItem(HIDE_KEY, next ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  };

  const { data, isLoading, isError, refetch } = useQuery<WalletData>({
    queryKey: ["wallet"],
    queryFn: async () => (await apiClient.get("/wallet")).data,
  });

  const { data: withdrawals } = useQuery<Withdrawal[]>({
    queryKey: ["myWithdrawals"],
    queryFn: async () => (await apiClient.get("/withdrawal")).data,
  });

  const total = (data?.fundingBalance || 0) + (data?.tradingBalance || 0);
  const inReview = (withdrawals || []).filter((w) => w.status === "pending").reduce((s, w) => s + w.amount, 0);
  const balance = wallet === "funding" ? data?.fundingBalance || 0 : data?.tradingBalance || 0;
  const mask = (v: string) => (hidden ? "****" : v);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["wallet"] }),
      queryClient.invalidateQueries({ queryKey: ["myWithdrawals"] }),
    ]);

  return (
    <div className="flex-1 flex flex-col bg-white">
      <Header title="My Assets">
        <div className="mt-1 rounded-card bg-white/15 border border-white/30 backdrop-blur-md p-4">
          <div className="flex items-center gap-1.5 text-[13px] text-white/85">
            Total asset value (USDT)
            <button
              type="button"
              onClick={toggleHidden}
              aria-label={hidden ? "Show balance" : "Hide balance"}
              className="w-7 h-7 -my-1 flex items-center justify-center rounded-full active:bg-white/15"
            >
              <Icon name={hidden ? "eye-off" : "eye"} size={17} />
            </button>
          </div>
          {isLoading ? (
            <Skeleton className="h-9 w-44 mt-1 bg-white/25" />
          ) : (
            <p className="num text-[30px] leading-9 font-bold mt-0.5">{mask(fmtAmount(total))}</p>
          )}
          <p className="num text-[13px] text-white/80 mt-0.5">≈ {mask(fmtUsd(total))}</p>
        </div>
      </Header>

      <Sheet>
        <PullToRefresh onRefresh={refresh}>
          <div className="grid grid-cols-3 gap-2 mb-6">
            <ActionTile icon="withdraw" label="Withdraw" onClick={() => router.push("/assets/withdraw")} />
            <ActionTile icon="deposit" label="Deposit" onClick={() => router.push("/assets/deposit")} />
            <ActionTile icon="transfer" label="Transfer" onClick={() => router.push("/assets/transfer")} />
          </div>

          <SectionTitle>My accounts</SectionTitle>

          <SegmentedTabs
            tabs={[
              { key: "funding", label: "Funding" },
              { key: "trading", label: "Trading" },
            ]}
            active={wallet}
            onChange={(k) => setWallet(k as typeof wallet)}
            className="mb-3"
          />

          {isError && !data ? (
            <ErrorState message="Couldn't load your balances" onRetry={() => refetch()} />
          ) : (
            <div className="bg-card rounded-card p-4 mb-3">
              <div className="flex items-center gap-2.5 mb-3">
                <CoinIcon symbol="USDT" size={30} />
                <div>
                  <p className="text-[15px] font-semibold text-ink">USDT</p>
                  <p className="text-[11px] text-ink-2">{wallet === "funding" ? "Funding wallet" : "Trading wallet"}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <p className="text-[11px] text-ink-2">Available</p>
                  {isLoading ? <Skeleton className="h-5 w-16 mt-1" /> : <p className="num text-[14px] font-semibold text-ink mt-0.5">{mask(fmtAmount(balance))}</p>}
                </div>
                <div>
                  <p className="text-[11px] text-ink-2">{wallet === "funding" ? "In review" : "Pending volume"}</p>
                  <p className="num text-[14px] font-semibold text-ink mt-0.5">
                    {mask(fmtAmount(wallet === "funding" ? inReview : data?.pendingVolumeRemaining || 0))}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-ink-2">Valuation (USDT)</p>
                  {isLoading ? <Skeleton className="h-5 w-16 mt-1 ml-auto" /> : <p className="num text-[14px] font-semibold text-ink mt-0.5">{mask(fmtAmount(balance))}</p>}
                </div>
              </div>
            </div>
          )}

          {wallet === "funding" && inReview > 0 && (
            <p className="text-[12px] text-ink-2 mb-3 px-1">
              In review: withdrawals waiting for approval. This amount has already left your available balance.
            </p>
          )}
          {wallet === "trading" && (data?.pendingVolumeRemaining || 0) > 0 && (
            <Notice tone="warning" className="mb-3">
              A 25% fee applies on Trading → Funding transfers until the pending volume is cleared by trade profits.
            </Notice>
          )}

          <MenuGroup className="mt-5">
            <MenuItem icon="records" label="Deposit records" onClick={() => router.push("/assets/history")} />
            <MenuItem icon="records" label="Withdrawal records" onClick={() => router.push("/assets/withdrawals")} />
          </MenuGroup>
        </PullToRefresh>
      </Sheet>
    </div>
  );
}
