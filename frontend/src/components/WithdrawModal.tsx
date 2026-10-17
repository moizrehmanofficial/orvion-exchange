"use client";

import { useState, FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import Modal from "./Modal";

interface WithdrawalAddress {
  _id: string;
  network: string;
  address: string;
  label: string;
  usableAfter: string;
}

export default function WithdrawModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [addressId, setAddressId] = useState("");
  const [fundingPassword, setFundingPassword] = useState("");
  const [error, setError] = useState("");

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
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      onClose();
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || "Something went wrong");
    },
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

  if (isLoading) {
    return (
      <Modal title="Withdraw" onClose={onClose}>
        <p className="text-slate-400 text-sm">Loading...</p>
      </Modal>
    );
  }

  if (!addresses || addresses.length === 0) {
    return (
      <Modal title="Withdraw" onClose={onClose}>
        <p className="text-slate-500 text-sm">
          You need to bind a withdrawal address before you can withdraw. Go to Profile → Security
          to add one.
        </p>
      </Modal>
    );
  }

  return (
    <Modal title="Withdraw" onClose={onClose}>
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
        <input
          type="password"
          placeholder="••••"
          value={fundingPassword}
          onChange={(e) => setFundingPassword(e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-6 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100"
          required
        />

        <button
          type="submit"
          disabled={mutation.isPending}
          className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
        >
          {mutation.isPending ? "Submitting..." : "Submit Withdrawal"}
        </button>
      </form>
    </Modal>
  );
}