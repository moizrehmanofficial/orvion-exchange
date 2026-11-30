"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { useAuthStore } from "@/store/authStore";
import TabBar from "@/components/TabBar";
import Pagination from "@/components/Pagination";
import ReviewActions from "@/components/ReviewActions";

interface Withdrawal {
  _id: string;
  amount: number;
  fee: number;
  netAmount: number;
  note: string;
  status: string;
  createdAt: string;
  userId: { uid: string; fullName: string; email: string };
}

const STATUS_STYLE: Record<string, string> = {
  approved: "bg-green-50 text-green-600",
  pending: "bg-orange-50 text-orange-600",
  rejected: "bg-red-50 text-red-600",
};

function PendingTab({ search }: { search: string }) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery<Withdrawal[]>({
    queryKey: ["adminPendingWithdrawals", search],
    queryFn: async () => (await apiClient.get(`/admin/withdrawals/pending?search=${encodeURIComponent(search)}`)).data,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["adminPendingWithdrawals"] });
  const approve = useMutation({
    mutationFn: (id: string) => apiClient.post(`/admin/withdrawals/${id}/approve`),
    onSuccess: refresh,
  });
  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiClient.post(`/admin/withdrawals/${id}/reject`, { reason }),
    onSuccess: refresh,
  });

  return (
    <div>
      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && data?.length === 0 && <p className="text-slate-400 text-sm">No pending withdrawals</p>}

      {data?.map((w) => (
        <div key={w._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
          <p className="font-semibold text-slate-900">{w.userId?.fullName}</p>
          <p className="text-xs text-blue-600 font-mono">UID: {w.userId?.uid}</p>
          <p className="text-xs text-slate-400 mb-2">{w.userId?.email}</p>
          <div className="flex justify-between text-sm py-1">
            <span className="text-slate-400">Amount</span>
            <span className="font-medium">${w.amount.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm py-1">
            <span className="text-slate-400">Fee (5%)</span>
            <span className="font-medium">${w.fee.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm py-1 mb-2">
            <span className="text-slate-400">Net Amount</span>
            <span className="font-medium">${w.netAmount.toFixed(2)}</span>
          </div>
          <p className="text-xs text-slate-400 mb-3 break-all">{w.note}</p>

          <ReviewActions
            disabled={approve.isPending || reject.isPending}
            onApprove={() => approve.mutate(w._id)}
            onReject={(reason) => reject.mutate({ id: w._id, reason })}
          />
        </div>
      ))}
    </div>
  );
}

function HistoryTab({ search }: { search: string }) {
  const [page, setPage] = useState(1);
  // Go back to page 1 whenever the search changes (React's "adjust state when a prop changes" pattern)
  const [lastSearch, setLastSearch] = useState(search);
  if (search !== lastSearch) {
    setLastSearch(search);
    setPage(1);
  }

  const { data, isLoading } = useQuery<{ withdrawals: Withdrawal[]; page: number; totalPages: number }>({
    queryKey: ["adminWithdrawalHistory", search, page],
    queryFn: async () => (await apiClient.get(`/admin/withdrawals/history?search=${encodeURIComponent(search)}&page=${page}&limit=20`)).data,
  });

  return (
    <div>
      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && data?.withdrawals.length === 0 && <p className="text-slate-400 text-sm">No withdrawals yet</p>}

      {data?.withdrawals.map((w) => (
        <div key={w._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
          <div className="flex justify-between items-start mb-1">
            <div>
              <p className="font-semibold text-slate-900">{w.userId?.fullName}</p>
              <p className="text-xs text-blue-600 font-mono">UID: {w.userId?.uid}</p>
              <p className="text-xs text-slate-400">{w.userId?.email}</p>
            </div>
            <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${STATUS_STYLE[w.status] || "bg-slate-100 text-slate-400"}`}>
              {w.status}
            </span>
          </div>
          <p className="text-lg font-bold text-slate-900 mt-1">${w.amount.toFixed(2)}</p>
          <p className="text-xs text-slate-400">Net ${w.netAmount.toFixed(2)} (fee ${w.fee.toFixed(2)})</p>
          <p className="text-xs text-slate-400">{new Date(w.createdAt).toLocaleString()}</p>
        </div>
      ))}

      {data && <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />}
    </div>
  );
}

export default function AdminWithdrawalsPage() {
  const user = useAuthStore((s) => s.user);
  const isMainAdmin = user?.role === "main_admin";
  const [tab, setTab] = useState("pending");
  const [search, setSearch] = useState("");

  const { data: pending } = useQuery<Withdrawal[]>({
    queryKey: ["adminPendingWithdrawals", ""],
    queryFn: async () => (await apiClient.get("/admin/withdrawals/pending")).data,
  });

  const tabs = [
    { key: "pending", label: "Pending", count: pending?.length },
    ...(isMainAdmin ? [{ key: "history", label: "History" }] : []),
  ];

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Withdrawals</h1>

      <TabBar tabs={tabs} active={tab} onChange={setTab} />

      <input
        type="text"
        placeholder="Search by UID, username, email, or phone"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 mb-4 text-sm"
      />

      {tab === "pending" && <PendingTab search={search} />}
      {tab === "history" && isMainAdmin && <HistoryTab search={search} />}
    </div>
  );
}