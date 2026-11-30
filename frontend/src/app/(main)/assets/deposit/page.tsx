"use client";

import { useState, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { apiClient } from "@/lib/apiClient";
import { BackIcon, CopyIcon, ClockIcon } from "@/components/icons";
import { apiErrorMessage } from "@/lib/apiError";

interface DepositResult {
  payAddress: string;
  amount: number;
  estimatedNetworkFee: number;
  totalToSend: number;
  network: string;
  currency: string;
  transactionId: string;
  expiresAt: string;
}

function SuccessOverlay({ amount, onDismiss, onViewHistory }: { amount: number; onDismiss: () => void; onViewHistory: () => void }) {
  return (
    <div className="fixed inset-0 bg-white flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-[380px] bg-white rounded-3xl p-8 text-center animate-[scaleIn_0.3s_ease-out]">
        <div className="relative w-20 h-20 mx-auto mb-5">
          <span className="absolute inset-0 rounded-full bg-green-400 opacity-75 animate-ping" />
          <span className="absolute inset-0 rounded-full bg-green-400 opacity-50 animate-ping" style={{ animationDelay: "0.5s" }} />
          <div className="relative w-20 h-20 bg-green-100 rounded-full flex items-center justify-center animate-[popIn_0.4s_ease-out_0.1s_both]">
            <div className="w-14 h-14 bg-green-500 rounded-full flex items-center justify-center text-white">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
        </div>
        <h2 className="text-lg font-semibold text-slate-900 mb-1">Deposit Confirmed</h2>
        <p className="text-sm text-slate-500 mb-6">
          ${amount.toFixed(2)} has been credited to your Funding Wallet.
        </p>
        <button
          onClick={onViewHistory}
          className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3 rounded-xl mb-2"
        >
          View Deposit History
        </button>
        <button onClick={onDismiss} className="w-full text-slate-400 text-sm font-medium py-2">
          Dismiss
        </button>
      </div>

      <style jsx global>{`
        @keyframes scaleIn { from { opacity: 0; transform: scale(0.9); } to { opacity: 1; transform: scale(1); } }
        @keyframes popIn { 0% { transform: scale(0); } 70% { transform: scale(1.1); } 100% { transform: scale(1); } }
      `}</style>
    </div>
  );
}

export default function DepositPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [network, setNetwork] = useState("TRC20");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [remaining, setRemaining] = useState("");
  const [expired, setExpired] = useState(false);
  const [result, setResult] = useState<DepositResult | null>(null);

  const { data: activeData, isLoading: checkingActive } = useQuery({
    queryKey: ["activeDeposit"],
    queryFn: async () => (await apiClient.get("/deposit/active")).data,
  });

  // Show an already active deposit as soon as it loads (adjusting state during render, not in an effect)
  const [loadedActive, setLoadedActive] = useState<typeof activeData>(undefined);
  if (activeData !== loadedActive) {
    setLoadedActive(activeData);
    if (activeData?.activeDeposit) {
      setResult(activeData.activeDeposit);
      setExpired(false);
    }
  }

  const mutation = useMutation({
    mutationFn: () => apiClient.post("/deposit", { amount: parseFloat(amount), network }),
    onSuccess: (res) => {
      setResult(res.data);
      setExpired(false);
    },
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const cancelMutation = useMutation({
    mutationFn: () => apiClient.post(`/deposit/${result!.transactionId}/cancel`),
    onSuccess: () => {
      setResult(null);
      setExpired(false);
      queryClient.invalidateQueries({ queryKey: ["activeDeposit"] });
    },
    onError: (err) => setError(apiErrorMessage(err, "Could not cancel the deposit")),
  });

  const { data: statusData } = useQuery({
    queryKey: ["depositStatus", result?.transactionId],
    queryFn: async () => (await apiClient.get(`/deposit/${result!.transactionId}/status`)).data,
    enabled: !!result,
    refetchInterval: (query) => {
      const s = query.state.data?.status;
      if (s === "pending") return 4000;
      if (s === "underpaid") return 10000;
      return false;
    },
  });

  useEffect(() => {
    if (!result?.expiresAt) return;
    const interval = setInterval(() => {
      const diff = new Date(result.expiresAt).getTime() - Date.now();
      if (diff <= 0) {
        setExpired(true);
        setRemaining("00:00");
        clearInterval(interval);
        return;
      }
      const minutes = Math.floor(diff / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setRemaining(`${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`);
    }, 1000);
    return () => clearInterval(interval);
  }, [result?.expiresAt]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    mutation.mutate();
  };

  const handleCopy = () => {
    if (!result) return;
    navigator.clipboard.writeText(result.payAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleStartNew = () => {
    setResult(null);
    setExpired(false);
    queryClient.invalidateQueries({ queryKey: ["activeDeposit"] });
  };

  const isUnderpaid = statusData?.status === "underpaid";
  const showSuccess = statusData?.status === "approved";
  // As soon as the deposit is confirmed, the whole background (QR/countdown) is hidden;
  // only the overlay shows, so there is no confusing "two screens" experience
  const showResult = !!result && !showSuccess && (!expired || isUnderpaid);
  const showExpired = expired && !showResult && !showSuccess;

  // When the overlay is dismissed the user goes Home, instead of getting stuck on the old QR screen
  const handleDismissSuccess = () => {
    setResult(null);
    router.push("/home");
  };

  if (checkingActive) return <div className="p-4 text-slate-400 text-sm">Loading...</div>;

  return (
    <div className="p-4">
      {!showSuccess && (
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => router.back()} className="text-slate-600">
            <BackIcon />
          </button>
          <h1 className="text-lg font-semibold">Deposit</h1>
        </div>
      )}

      {showResult ? (
        <div>
          <div className="bg-gradient-to-br from-blue-600 to-blue-500 text-white rounded-2xl p-5 mb-4 text-center">
            <p className="text-sm opacity-80 mb-1">Deposit Amount</p>
            <p className="text-3xl font-bold tracking-tight">{result!.amount}</p>
            <p className="text-sm opacity-90 mt-1">+ {result!.estimatedNetworkFee} network fee</p>
            <p className="text-xs opacity-70 mt-1">{result!.currency} · {result!.network}</p>

            <div className="flex items-center justify-center gap-2 mt-4 bg-white/15 rounded-full py-1.5 px-3 text-xs">
              <ClockIcon /> Expires in {remaining}
            </div>
          </div>

          {isUnderpaid && (
            <div className="bg-amber-50 rounded-xl p-4 mb-4">
              <p className="text-sm font-semibold text-amber-700 mb-1">Payment Under Review</p>
              <p className="text-xs text-amber-700">
                We received less than the requested amount. Our team is reviewing it and will update your balance soon.
              </p>
            </div>
          )}

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 mb-4 flex flex-col items-center">
            <div className="p-3 bg-white rounded-xl border border-slate-100 mb-3">
              <QRCodeSVG value={result!.payAddress} size={180} />
            </div>
            <p className="text-xs text-slate-400 mb-1">Deposit Address</p>
            <p className="text-sm font-mono break-all text-slate-800 text-center mb-3">{result!.payAddress}</p>
            <button
              onClick={handleCopy}
              className="w-full flex items-center justify-center gap-2 bg-slate-100 text-slate-700 text-sm font-medium py-2.5 rounded-xl"
            >
              <CopyIcon /> {copied ? "Copied!" : "Copy Address"}
            </button>
          </div>

          <div className="bg-orange-50 rounded-xl p-4 mb-4">
            <p className="text-xs text-orange-700">
              Wrong amount or network? Cancel below and start a new request rather than sending to
              this address anyway.
            </p>
          </div>

          {error && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-3">{error}</div>}

          {!isUnderpaid && (
            <button
              onClick={() => { setError(""); cancelMutation.mutate(); }}
              disabled={cancelMutation.isPending}
              className="w-full bg-red-50 text-red-600 text-sm font-medium py-3 rounded-xl disabled:opacity-50"
            >
              {cancelMutation.isPending ? "Cancelling..." : "Cancel This Deposit Request"}
            </button>
          )}

          <p className="text-xs text-slate-400 text-center mt-4">
            You can check the status of this deposit under your deposit history.
          </p>
        </div>
      ) : showExpired ? (
        <div className="text-center py-10">
          <p className="text-slate-500 text-sm mb-4">
            This deposit request has expired. Please start a new one if you still want to deposit.
          </p>
          <button
            onClick={handleStartNew}
            className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl"
          >
            Start New Deposit
          </button>
        </div>
      ) : !showSuccess ? (
        <form onSubmit={handleSubmit}>
          {error && (
            <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-4">{error}</div>
          )}

          <label className="text-xs font-medium text-slate-500 mb-1.5 block">Amount (USD)</label>
          <input
            type="number"
            min="50"
            max="100000"
            step="1"
            placeholder="Min $50 — Max $100,000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100"
            required
          />
          <p className="text-xs text-slate-400 mb-4">
            Your first deposit earns a 5% bonus. If someone referred you, they earn 5% too.
          </p>

          <label className="text-xs font-medium text-slate-500 mb-1.5 block">Network</label>
          <select
            value={network}
            onChange={(e) => setNetwork(e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="TRC20">TRC20</option>
            <option value="ERC20">ERC20</option>
            <option value="BEP20">BEP20</option>
          </select>
          <p className="text-xs text-slate-400 mb-6">
            A small network fee will be added. The address is valid for 60 minutes.
          </p>

          <button
            type="submit"
            disabled={mutation.isPending}
            className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
          >
            {mutation.isPending ? "Generating address..." : "Get Deposit Address"}
          </button>
        </form>
      ) : null}

      {showSuccess && result && (
        <SuccessOverlay
          amount={statusData?.amount ?? result.amount}
          onDismiss={handleDismissSuccess}
          onViewHistory={() => router.push("/assets/history")}
        />
      )}
    </div>
  );
}