"use client";

import { useState, FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import Modal from "./Modal";

export default function TransferModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [direction, setDirection] = useState<"funding_to_trading" | "trading_to_funding">(
    "funding_to_trading"
  );
  const [error, setError] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      apiClient.post("/wallet/transfer", { amount: parseFloat(amount), direction }),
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
    mutation.mutate();
  };

  return (
    <Modal title="Transfer" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        {error && (
          <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-4">{error}</div>
        )}

        <div className="flex bg-slate-100 rounded-xl p-1 mb-4">
          <button
            type="button"
            onClick={() => setDirection("funding_to_trading")}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
              direction === "funding_to_trading" ? "bg-white shadow-sm" : "text-slate-500"
            }`}
          >
            Funding → Trading
          </button>
          <button
            type="button"
            onClick={() => setDirection("trading_to_funding")}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
              direction === "trading_to_funding" ? "bg-white shadow-sm" : "text-slate-500"
            }`}
          >
            Trading → Funding
          </button>
        </div>

        {direction === "trading_to_funding" && (
          <p className="text-xs text-orange-500 bg-orange-50 rounded-lg px-3 py-2 mb-4">
            A 25% fee may apply if your pending trading volume hasn&apos;t been earned back yet.
          </p>
        )}

        <label className="text-xs font-medium text-slate-500 mb-1.5 block">Amount (USD)</label>
        <input
          type="number"
          min="0.01"
          step="0.01"
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-6 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100"
          required
        />

        <button
          type="submit"
          disabled={mutation.isPending}
          className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
        >
          {mutation.isPending ? "Transferring..." : "Transfer"}
        </button>
      </form>
    </Modal>
  );
}