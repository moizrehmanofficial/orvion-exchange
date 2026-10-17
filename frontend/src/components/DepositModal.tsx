"use client";

import { useState, FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import Modal from "./Modal";

export default function DepositModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [network, setNetwork] = useState("TRC20");
  const [txId, setTxId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const mutation = useMutation({
    mutationFn: () =>
      apiClient.post("/deposit", { amount: parseFloat(amount), network, txId }),
    onSuccess: () => {
      setSuccess(true);
      queryClient.invalidateQueries({ queryKey: ["deposits"] });
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || "Something went wrong");
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    mutation.mutate();
  };

  if (success) {
    return (
      <Modal title="Deposit" onClose={onClose}>
        <p className="text-green-600 text-sm bg-green-50 rounded-lg px-4 py-3">
          Deposit request submitted. It will be credited after admin approval.
        </p>
      </Modal>
    );
  }

  return (
    <Modal title="Deposit" onClose={onClose}>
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

        <label className="text-xs font-medium text-slate-500 mb-1.5 block">Network</label>
        <select
          value={network}
          onChange={(e) => setNetwork(e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100"
        >
          <option value="TRC20">TRC20</option>
          <option value="ERC20">ERC20</option>
          <option value="BEP20">BEP20</option>
        </select>

        <label className="text-xs font-medium text-slate-500 mb-1.5 block">Transaction ID</label>
        <input
          type="text"
          placeholder="Paste your TXID here"
          value={txId}
          onChange={(e) => setTxId(e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-6 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100"
          required
        />

        <button
          type="submit"
          disabled={mutation.isPending}
          className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
        >
          {mutation.isPending ? "Submitting..." : "Submit Deposit"}
        </button>
      </form>
    </Modal>
  );
}