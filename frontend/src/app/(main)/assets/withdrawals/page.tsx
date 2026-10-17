"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { BackIcon } from "@/components/icons";

interface Withdrawal {
  _id: string;
  amount: number;
  fee: number;
  netAmount: number;
  status: string;
  note: string;
  createdAt: string;
}

export default function WithdrawalHistoryPage() {
  const router = useRouter();

  const { data: withdrawals, isLoading } = useQuery<Withdrawal[]>({
    queryKey: ["myWithdrawals"],
    queryFn: async () => (await apiClient.get("/withdrawal")).data,
  });

  const statusStyle = (status: string) => {
    const styles: Record<string, string> = {
      approved: "bg-green-50 text-green-600",
      pending: "bg-orange-50 text-orange-600",
      rejected: "bg-red-50 text-red-600",
    };
    return styles[status] || "bg-slate-100 text-slate-400";
  };

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="text-slate-600">
          <BackIcon />
        </button>
        <h1 className="text-lg font-semibold">Withdrawal History</h1>
      </div>

      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && withdrawals?.length === 0 && (
        <p className="text-slate-400 text-sm">No withdrawals yet</p>
      )}

      {withdrawals?.map((w) => (
        <div key={w._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
          <div className="flex justify-between items-start mb-2">
            <p className="text-lg font-bold text-slate-900">${w.amount.toFixed(2)}</p>
            <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${statusStyle(w.status)}`}>
              {w.status === "pending" ? "Processing" : w.status}
            </span>
          </div>
          <div className="flex justify-between text-sm py-0.5">
            <span className="text-slate-400">Fee</span>
            <span className="text-slate-700">${w.fee.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm py-0.5 mb-1">
            <span className="text-slate-400">Net Received</span>
            <span className="text-slate-700">${w.netAmount.toFixed(2)}</span>
          </div>
          <p className="text-xs text-slate-400">{new Date(w.createdAt).toLocaleString()}</p>
        </div>
      ))}
    </div>
  );
}