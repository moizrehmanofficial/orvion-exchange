"use client";

import { useState, FormEvent, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { BackIcon } from "@/components/icons";
import { apiErrorMessage } from "@/lib/apiError";

interface WalletData {
  fundingBalance: number;
  tradingBalance: number;
  pendingVolumeRemaining: number;
}

export default function TransferPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [direction, setDirection] = useState<"funding_to_trading" | "trading_to_funding">(
    "funding_to_trading"
  );
  const [error, setError] = useState("");

  const { data: wallet } = useQuery<WalletData>({
    queryKey: ["wallet"],
    queryFn: async () => (await apiClient.get("/wallet")).data,
  });

  const mutation = useMutation({
    mutationFn: () => apiClient.post("/wallet/transfer", { amount: parseFloat(amount), direction }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      router.push("/assets");
    },
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    mutation.mutate();
  };

  const availableBalance =
    direction === "funding_to_trading" ? wallet?.fundingBalance || 0 : wallet?.tradingBalance || 0;

  const hasPendingVolume = (wallet?.pendingVolumeRemaining || 0) > 0;

  const handleMax = () => {
    // floor: rounding up used to make the amount larger than the balance
    setAmount((Math.floor(availableBalance * 100) / 100).toFixed(2));
  };

  // Live preview: as soon as an amount is typed, show the fee and the amount received
  const preview = useMemo(() => {
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) return null;

    if (direction === "funding_to_trading") {
      return { fee: 0, netAmount: numAmount };
    }

    const fee = hasPendingVolume ? numAmount * 0.25 : 0;
    const netAmount = numAmount - fee;
    return { fee, netAmount };
  }, [amount, direction, hasPendingVolume]);

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="text-slate-600">
          <BackIcon />
        </button>
        <h1 className="text-lg font-semibold">Transfer</h1>
      </div>

      <form onSubmit={handleSubmit}>
        {error && (
          <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-4">{error}</div>
        )}

        <div className="flex bg-slate-100 rounded-xl p-1 mb-4">
          <button
            type="button"
            onClick={() => {
              setDirection("funding_to_trading");
              setAmount("");
            }}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
              direction === "funding_to_trading" ? "bg-white shadow-sm" : "text-slate-500"
            }`}
          >
            Funding → Trading
          </button>
          <button
            type="button"
            onClick={() => {
              setDirection("trading_to_funding");
              setAmount("");
            }}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
              direction === "trading_to_funding" ? "bg-white shadow-sm" : "text-slate-500"
            }`}
          >
            Trading → Funding
          </button>
        </div>

        {/* Available balance card: always visible, changes with the direction */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-4">
          <p className="text-xs text-slate-400 mb-1">
            {direction === "funding_to_trading" ? "Funding Wallet Balance" : "Trading Wallet Balance"}
          </p>
          <p className="text-2xl font-bold text-slate-900">${availableBalance.toFixed(2)}</p>
        </div>

        {/* Pending volume: always shown prominently whenever it is > 0, in both directions */}
        {hasPendingVolume && (
          <div className="bg-orange-50 rounded-xl p-4 mb-4">
            <p className="text-xs text-orange-700 font-medium mb-1">
              Pending Volume: ${wallet?.pendingVolumeRemaining.toFixed(2)}
            </p>
            <p className="text-xs text-orange-700">
              A 25% platform fee applies on Trading → Funding transfers until this pending volume is
              cleared by trade profits.
            </p>
          </div>
        )}

        <label className="text-xs font-medium text-slate-500 mb-1.5 block">Amount (USD)</label>
        <div className="relative mb-2">
          <input
            type="number"
            min="0.01"
            max={availableBalance}
            step="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-3.5 py-3 pr-16 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100"
            required
          />
          <button
            type="button"
            onClick={handleMax}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-blue-600 text-xs font-semibold bg-blue-50 px-2.5 py-1.5 rounded-lg"
          >
            MAX
          </button>
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Available: ${availableBalance.toFixed(2)}
        </p>

        {/* Live fee/receive preview: only when an amount is typed, the direction is Trading→Funding and there is pending volume */}
        {preview && direction === "trading_to_funding" && (
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-4">
            <div className="flex justify-between text-sm py-1">
              <span className="text-slate-400">Transfer Amount</span>
              <span className="font-medium text-slate-800">${parseFloat(amount).toFixed(2)}</span>
            </div>
            {hasPendingVolume ? (
              <div className="flex justify-between text-sm py-1">
                <span className="text-slate-400">Platform Fee (25%)</span>
                <span className="font-medium text-red-500">-${preview.fee.toFixed(2)}</span>
              </div>
            ) : (
              <div className="flex justify-between text-sm py-1">
                <span className="text-slate-400">Platform Fee</span>
                <span className="font-medium text-green-600">$0.00 (no pending volume)</span>
              </div>
            )}
            <div className="flex justify-between text-sm py-1.5 border-t border-slate-100 mt-1 pt-2">
              <span className="text-slate-600 font-medium">You Will Receive</span>
              <span className="font-semibold text-blue-600">${preview.netAmount.toFixed(2)}</span>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={mutation.isPending}
          className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
        >
          {mutation.isPending ? "Transferring..." : "Transfer"}
        </button>
      </form>
    </div>
  );
}