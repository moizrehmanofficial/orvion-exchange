"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { BackIcon, HistoryIcon, EyeIcon, EyeOffIcon } from "@/components/icons";
import { apiErrorMessage } from "@/lib/apiError";

interface WithdrawalAddress {
  _id: string;
  network: string;
  address: string;
  label: string;
}

export default function WithdrawPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [addressId, setAddressId] = useState("");
  const [fundingPassword, setFundingPassword] = useState("");
  const [showFundingPassword, setShowFundingPassword] = useState(false);
  const [twoFACode, setTwoFACode] = useState("");
  const [error, setError] = useState("");

  // Users with 2FA turned on must confirm each withdrawal with their authenticator code
  const { data: me } = useQuery<{ isTwoFAEnabled: boolean }>({
    queryKey: ["me"],
    queryFn: async () => (await apiClient.get("/auth/me")).data,
  });
  const needs2FA = !!me?.isTwoFAEnabled;

  const { data: addresses, isLoading } = useQuery<WithdrawalAddress[]>({
    queryKey: ["withdrawalAddresses"],
    queryFn: async () => (await apiClient.get("/security/withdrawal-address")).data,
  });

  const mutation = useMutation({
    mutationFn: () =>
      apiClient.post("/withdrawal", {
        amount: parseFloat(amount),
        withdrawalAddressId: addressId,
        fundingPassword,
        ...(needs2FA && { twoFACode }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      router.push("/assets/withdrawals");
    },
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!addressId) {
      setError("Please select a withdrawal address");
      return;
    }
    mutation.mutate();
  };

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="text-slate-600">
            <BackIcon />
          </button>
          <h1 className="text-lg font-semibold">Withdraw</h1>
        </div>
        <button
          onClick={() => router.push("/assets/withdrawals")}
          className="flex items-center gap-1.5 bg-slate-100 text-slate-600 text-xs font-medium px-3 py-1.5 rounded-full"
        >
          <HistoryIcon /> History
        </button>
      </div>

      {isLoading ? (
        <p className="text-slate-400 text-sm">Loading...</p>
      ) : !addresses || addresses.length === 0 ? (
        <p className="text-slate-500 text-sm">
          You need to bind a withdrawal address before you can withdraw. Go to Profile → Security
          to add one.
        </p>
      ) : (
        <form onSubmit={handleSubmit}>
          {error && (
            <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-4">{error}</div>
          )}

          <label className="text-xs font-medium text-slate-500 mb-1.5 block">Amount (USD)</label>
          <input
            type="number"
            min="10"
            step="0.01"
            placeholder="Minimum $10"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100"
            required
          />

          <label className="text-xs font-medium text-slate-500 mb-1.5 block">Withdrawal Address</label>
          <select
            value={addressId}
            onChange={(e) => setAddressId(e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100"
            required
          >
            <option value="">Select an address</option>
            {addresses.map((addr) => (
              <option key={addr._id} value={addr._id}>
                {addr.label} ({addr.network}) — {addr.address.slice(0, 8)}...
              </option>
            ))}
          </select>

          <label className="text-xs font-medium text-slate-500 mb-1.5 block">Funding Password</label>
          <div className={`relative ${needs2FA ? "mb-4" : "mb-6"}`}>
            <input
              type={showFundingPassword ? "text" : "password"}
              placeholder="••••••"
              value={fundingPassword}
              onChange={(e) => setFundingPassword(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 pr-11 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100"
              required
            />
            <button
              type="button"
              onClick={() => setShowFundingPassword(!showFundingPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            >
              {showFundingPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>

          {needs2FA && (
            <>
              <label className="text-xs font-medium text-slate-500 mb-1.5 block">2FA Code</label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="6-digit code from your authenticator app"
                value={twoFACode}
                onChange={(e) => setTwoFACode(e.target.value.replace(/\D/g, ""))}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-6 text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-100"
                required
              />
            </>
          )}

          <button
            type="submit"
            disabled={mutation.isPending}
            className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
          >
            {mutation.isPending ? "Submitting..." : "Submit Withdrawal"}
          </button>
        </form>
      )}
    </div>
  );
}