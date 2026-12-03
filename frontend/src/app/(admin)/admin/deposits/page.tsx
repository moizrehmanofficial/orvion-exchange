"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { useAuthStore } from "@/store/authStore";
import TabBar from "@/components/TabBar";
import Pagination from "@/components/Pagination";
import { apiErrorMessage } from "@/lib/apiError";

interface Deposit {
  _id: string;
  amount: number;
  requestedAmount?: number;
  payAmount?: number;
  actuallyPaid?: number;
  status: string;
  resolution?: string;
  createdAt: string;
  userId: { uid: string; fullName: string; email: string };
}

const STATUS_STYLE: Record<string, string> = {
  approved: "bg-green-50 text-green-600",
  completed: "bg-green-50 text-green-600",
  pending: "bg-orange-50 text-orange-600",
  underpaid: "bg-amber-50 text-amber-600",
  rejected: "bg-red-50 text-red-600",
};

const RESOLUTION_LABEL: Record<string, string> = {
  admin_full: "Approved in full by admin",
  admin_partial: "Approved partially by admin",
  admin_rejected: "Rejected by admin",
};

function ReviewCard({ d }: { d: Deposit }) {
  const queryClient = useQueryClient();
  const received = d.actuallyPaid ?? 0;
  const suggested = Math.floor(received * 100) / 100;

  const [partial, setPartial] = useState(suggested > 0 && suggested < d.amount ? String(suggested) : "");
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState("");

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["adminUnderpaid"] });
    queryClient.invalidateQueries({ queryKey: ["adminDeposits"] });
  };

  const approve = useMutation({
    mutationFn: (payload: { mode: "full" | "partial"; amount?: number }) =>
      apiClient.post(`/admin/deposits/${d._id}/approve`, payload),
    onSuccess: refresh,
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const reject = useMutation({
    mutationFn: () => apiClient.post(`/admin/deposits/${d._id}/reject`, { reason }),
    onSuccess: refresh,
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const busy = approve.isPending || reject.isPending;

  const handleFull = () => {
    if (
      confirm(
        `Only ${received} of ${d.payAmount ?? "?"} USDT came through NOWPayments.\n\nApprove in full ONLY if the remaining amount has reached the company wallet. The user gets $${d.amount.toFixed(2)}, and the remaining amount is counted in revenue as received outside NOWPayments.`
      )
    ) {
      approve.mutate({ mode: "full" });
    }
  };

  const handlePartial = () => {
    const value = parseFloat(partial);
    if (!(value > 0) || value >= d.amount) {
      setError(`Enter an amount above 0 and below $${d.amount.toFixed(2)}`);
      return;
    }
    setError("");
    approve.mutate({ mode: "partial", amount: value });
  };

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-amber-100 mb-3">
      <p className="font-semibold text-slate-900">{d.userId?.fullName}</p>
      <p className="text-xs text-blue-600 font-mono">UID: {d.userId?.uid}</p>
      <p className="text-xs text-slate-400 mb-3">{d.userId?.email}</p>

      <div className="bg-amber-50 rounded-xl p-3 mb-3 text-sm">
        <div className="flex justify-between py-0.5">
          <span className="text-slate-500">Requested</span>
          <span className="font-semibold">${d.amount.toFixed(2)}</span>
        </div>
        <div className="flex justify-between py-0.5">
          <span className="text-slate-500">Expected to send</span>
          <span className="font-medium">{d.payAmount} USDT</span>
        </div>
        <div className="flex justify-between py-0.5">
          <span className="text-slate-500">Received</span>
          <span className="font-semibold text-amber-700">{received} USDT</span>
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-600 text-xs rounded-lg px-3 py-2 mb-3">{error}</div>}

      {rejecting ? (
        <div>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason (shown to the user)"
            className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              onClick={() => reject.mutate()}
              disabled={busy}
              className="flex-1 bg-red-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
            >
              Confirm Reject
            </button>
            <button
              onClick={() => setRejecting(false)}
              className="flex-1 bg-slate-100 text-slate-600 text-sm font-medium py-2.5 rounded-xl"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <label className="text-xs font-medium text-slate-500 mb-1.5 block">Partial amount to credit (USD)</label>
          <div className="flex gap-2 mb-2">
            <input
              type="number"
              step="0.01"
              value={partial}
              onChange={(e) => setPartial(e.target.value)}
              className="flex-1 border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
            />
            <button
              onClick={handlePartial}
              disabled={busy}
              className="bg-blue-600 text-white text-sm font-medium px-4 rounded-xl disabled:opacity-50"
            >
              Approve Partial
            </button>
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleFull}
              disabled={busy}
              className="flex-1 bg-green-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
            >
              Approve Full (${d.amount.toFixed(2)})
            </button>
            <button
              onClick={() => setRejecting(true)}
              disabled={busy}
              className="flex-1 bg-red-50 text-red-600 text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
            >
              Reject
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function ReviewTab() {
  const { data, isLoading } = useQuery<Deposit[]>({
    queryKey: ["adminUnderpaid"],
    queryFn: async () => (await apiClient.get("/admin/deposits/underpaid")).data,
  });

  return (
    <div>
      <p className="text-xs text-slate-400 mb-3">
        These payments arrived with less than the requested amount and need a manual decision.
      </p>
      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && data?.length === 0 && <p className="text-slate-400 text-sm">Nothing needs review</p>}
      {data?.map((d) => (
        <ReviewCard key={d._id} d={d} />
      ))}
    </div>
  );
}

function HistoryTab() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  // Go back to page 1 whenever the search changes (React's "adjust state when a prop changes" pattern)
  const [lastSearch, setLastSearch] = useState(search);
  if (search !== lastSearch) {
    setLastSearch(search);
    setPage(1);
  }

  const { data, isLoading } = useQuery<{ deposits: Deposit[]; page: number; totalPages: number }>({
    queryKey: ["adminDeposits", search, page],
    queryFn: async () => (await apiClient.get(`/admin/deposits?search=${encodeURIComponent(search)}&page=${page}&limit=20`)).data,
  });

  return (
    <div>
      <input
        type="text"
        placeholder="Search by UID, username, email, or phone"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 mb-4 text-sm"
      />

      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && data?.deposits.length === 0 && <p className="text-slate-400 text-sm">No deposits yet</p>}

      {data?.deposits.map((d) => (
        <div key={d._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
          <div className="flex justify-between items-start mb-1">
            <div>
              <p className="font-semibold text-slate-900">{d.userId?.fullName}</p>
              <p className="text-xs text-blue-600 font-mono">UID: {d.userId?.uid}</p>
              <p className="text-xs text-slate-400">{d.userId?.email}</p>
            </div>
            <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${STATUS_STYLE[d.status] || "bg-slate-100 text-slate-400"}`}>
              {d.status === "underpaid" ? "needs review" : d.status}
            </span>
          </div>

          <p className="text-lg font-bold text-slate-900 mt-1">${d.amount.toFixed(2)}</p>
          {d.requestedAmount !== undefined && (
            <p className="text-xs text-amber-600">Requested ${d.requestedAmount.toFixed(2)}, credited ${d.amount.toFixed(2)}</p>
          )}
          {d.resolution && RESOLUTION_LABEL[d.resolution] && (
            <p className="text-xs text-slate-400">{RESOLUTION_LABEL[d.resolution]}</p>
          )}
          <p className="text-xs text-slate-400">{new Date(d.createdAt).toLocaleString()}</p>
        </div>
      ))}

      {data && <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />}
    </div>
  );
}

export default function AdminDepositsPage() {
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState("review");

  const isMainAdmin = user?.role === "main_admin";

  const { data: underpaid } = useQuery<Deposit[]>({
    queryKey: ["adminUnderpaid"],
    queryFn: async () => (await apiClient.get("/admin/deposits/underpaid")).data,
    enabled: isMainAdmin,
  });

  if (!isMainAdmin) {
    return (
      <div className="p-4">
        <p className="text-slate-400 text-sm">Only Main Admin can access this page.</p>
      </div>
    );
  }

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-1">Deposits</h1>
      <p className="text-xs text-slate-400 mb-4">
        Deposits are credited automatically. Only underpaid payments need a manual decision.
      </p>

      <TabBar
        tabs={[
          { key: "review", label: "Needs Review", count: underpaid?.length },
          { key: "history", label: "History" },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "review" && <ReviewTab />}
      {tab === "history" && <HistoryTab />}
    </div>
  );
}