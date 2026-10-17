"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { ArrowUpIcon, ArrowDownIcon, TransferIcon, HistoryIcon } from "@/components/icons";

interface WalletData {
  fundingBalance: number;
  tradingBalance: number;
  pendingVolumeRemaining: number;
}

export default function AssetsPage() {
  const router = useRouter();

  const { data, isLoading } = useQuery<WalletData>({
    queryKey: ["wallet"],
    queryFn: async () => (await apiClient.get("/wallet")).data,
  });

  const total = (data?.fundingBalance || 0) + (data?.tradingBalance || 0);

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">My Assets</h1>

      <div className="bg-blue-600 text-white rounded-xl p-5 mb-6">
        <p className="text-sm opacity-80">Total Balance</p>
        <p className="text-3xl font-bold mt-1">
          {isLoading ? "..." : `$${total.toFixed(2)}`}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-6">
        <button
          onClick={() => router.push("/assets/deposit")}
          className="flex flex-col items-center gap-2 bg-white rounded-lg p-4 shadow-sm"
        >
          <ArrowDownIcon />
          <span className="text-sm">Deposit</span>
        </button>
        <button
          onClick={() => router.push("/assets/withdraw")}
          className="flex flex-col items-center gap-2 bg-white rounded-lg p-4 shadow-sm"
        >
          <ArrowUpIcon />
          <span className="text-sm">Withdraw</span>
        </button>
        <button
          onClick={() => router.push("/assets/transfer")}
          className="flex flex-col items-center gap-2 bg-white rounded-lg p-4 shadow-sm"
        >
          <TransferIcon />
          <span className="text-sm">Transfer</span>
        </button>
      </div>

      <h2 className="font-semibold mb-2">My Wallets</h2>

      <div className="grid grid-cols-2 gap-2 mb-4">
        <button
          onClick={() => router.push("/assets/history")}
          className="flex items-center justify-center gap-1.5 bg-white border border-slate-200 text-slate-600 text-sm font-medium py-2.5 rounded-xl"
        >
          <HistoryIcon /> Deposit History
        </button>
        <button
          onClick={() => router.push("/assets/withdrawals")}
          className="flex items-center justify-center gap-1.5 bg-white border border-slate-200 text-slate-600 text-sm font-medium py-2.5 rounded-xl"
        >
          <HistoryIcon /> Withdrawal History
        </button>
      </div>

      <div className="bg-white rounded-lg p-4 shadow-sm mb-3">
        <p className="text-gray-500 text-sm">Funding Wallet</p>
        <p className="text-xl font-semibold">
          {isLoading ? "..." : `$${(data?.fundingBalance || 0).toFixed(2)}`}
        </p>
      </div>

      <div className="bg-white rounded-lg p-4 shadow-sm mb-3">
        <p className="text-gray-500 text-sm">Trading Wallet</p>
        <p className="text-xl font-semibold">
          {isLoading ? "..." : `$${(data?.tradingBalance || 0).toFixed(2)}`}
        </p>
        {(data?.pendingVolumeRemaining || 0) > 0 && (
          <p className="text-xs text-orange-500 mt-1">
            ${data?.pendingVolumeRemaining.toFixed(2)} pending volume — 25% fee applies on transfer
          </p>
        )}
      </div>
    </div>
  );
}