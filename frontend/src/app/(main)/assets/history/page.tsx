"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { BackIcon } from "@/components/icons";

interface Deposit {
  _id: string;
  amount: number;
  status: string;
  createdAt: string;
}

export default function DepositHistoryPage() {
  const router = useRouter();

  const { data: deposits, isLoading } = useQuery<Deposit[]>({
    queryKey: ["myDeposits"],
    queryFn: async () => (await apiClient.get("/deposit")).data,
    refetchInterval: 10000,
  });

  const statusStyle = (status: string) => {
    const styles: Record<string, string> = {
      approved: "bg-green-50 text-green-600",
      completed: "bg-green-50 text-green-600",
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
        <h1 className="text-lg font-semibold">Deposit History</h1>
      </div>

      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && deposits?.length === 0 && (
        <p className="text-slate-400 text-sm">No deposits yet</p>
      )}

      {deposits?.map((d) => (
        <div key={d._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
          <div className="flex justify-between items-start mb-1">
            <p className="text-lg font-bold text-slate-900">${d.amount.toFixed(2)}</p>
            <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${statusStyle(d.status)}`}>
              {d.status === "pending" ? "Waiting" : d.status}
            </span>
          </div>
          <p className="text-xs text-slate-400">{new Date(d.createdAt).toLocaleString()}</p>
        </div>
      ))}
    </div>
  );
}