"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import Avatar from "@/components/Avatar";
import Pagination from "@/components/Pagination";

interface Purchase {
  _id: string;
  avatarKey: string;
  tier: "premium" | "ultra";
  price: number;
  createdAt: string;
  user: { uid: string; username: string; email: string; fullName: string };
}

interface SalesResponse {
  canReset: boolean;
  resetAt?: string;
  purchases: Purchase[];
  page: number;
  totalPages: number;
  revenue: {
    total: number;
    count: number;
    byTier: Record<"premium" | "ultra", { count: number; revenue: number }>;
  };
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });

export default function AdminAvatarSalesPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const queryClient = useQueryClient();
  // Go back to page 1 whenever the search changes (React's "adjust state when a prop changes" pattern)
  const [lastSearch, setLastSearch] = useState(search);
  if (search !== lastSearch) {
    setLastSearch(search);
    setPage(1);
  }

  const { data, isLoading } = useQuery<SalesResponse>({
    queryKey: ["adminAvatarSales", search, page],
    queryFn: async () =>
      (await apiClient.get(`/admin/avatar-sales?search=${encodeURIComponent(search)}&page=${page}&limit=20`)).data,
  });

  const reset = useMutation({
    mutationFn: () => apiClient.post("/admin/avatar-sales/reset"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["adminAvatarSales"] });
      setConfirming(false);
    },
  });

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Avatar Sales</h1>

      {data && (
        <div className="bg-gradient-to-br from-amber-500 to-orange-500 text-white rounded-2xl p-5 mb-4">
          <p className="text-sm opacity-90 mb-1">Avatar Revenue</p>
          <p className="text-3xl font-bold mb-3">${data.revenue.total.toFixed(2)}</p>
          <div className="border-t border-white/25 pt-3 grid grid-cols-3 gap-2 text-xs">
            <div>
              <p className="opacity-80">Sold</p>
              <p className="text-base font-semibold">{data.revenue.count}</p>
            </div>
            <div>
              <p className="opacity-80">Premium</p>
              <p className="text-base font-semibold">
                {data.revenue.byTier.premium.count} · ${data.revenue.byTier.premium.revenue.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="opacity-80">Ultra</p>
              <p className="text-base font-semibold">
                {data.revenue.byTier.ultra.count} · ${data.revenue.byTier.ultra.revenue.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      )}

      {data?.canReset && (
        <div className="bg-amber-50 rounded-2xl p-4 mb-4">
          <p className="text-xs text-amber-700 mb-3">
            Counting avatar revenue since{" "}
            {data.resetAt && new Date(data.resetAt).getTime() > 0
              ? new Date(data.resetAt).toLocaleString()
              : "the beginning"}
            . Reset only moves the starting point to now. No purchase, avatar or history is deleted.
          </p>
          {!confirming ? (
            <button
              onClick={() => setConfirming(true)}
              className="w-full bg-amber-600 text-white text-sm font-medium py-2.5 rounded-xl"
            >
              Reset Avatar Revenue
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={() => reset.mutate()}
                disabled={reset.isPending}
                className="flex-1 bg-amber-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
              >
                {reset.isPending ? "Resetting..." : "Yes, Reset Now"}
              </button>
              <button
                onClick={() => setConfirming(false)}
                className="flex-1 bg-white text-slate-600 text-sm font-medium py-2.5 rounded-xl border border-amber-200"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      )}

      <input
        type="text"
        placeholder="Search by UID, username or email"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 mb-4 text-sm"
      />

      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && data?.purchases.length === 0 && <p className="text-slate-400 text-sm">No avatar purchases yet</p>}

      {data?.purchases.map((p) => (
        <div key={p._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3 flex gap-3">
          <Avatar avatarKey={p.avatarKey} size={56} />
          <div className="flex-1 min-w-0">
            <div className="flex justify-between items-start gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 truncate">{p.user.fullName}</p>
                <p className="text-xs text-blue-600 font-mono">UID: {p.user.uid}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-bold text-slate-900">${p.price.toFixed(2)}</p>
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                    p.tier === "ultra" ? "bg-purple-50 text-purple-600" : "bg-amber-50 text-amber-600"
                  }`}
                >
                  {p.tier === "ultra" ? "Ultra" : "Premium"} · {p.avatarKey}
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-400 truncate mt-1">@{p.user.username} · {p.user.email}</p>
            <p className="text-xs text-slate-400">
              {formatDate(p.createdAt)}, {formatTime(p.createdAt)}
            </p>
          </div>
        </div>
      ))}

      {data && <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />}
    </div>
  );
}