"use client";

import { useState, FormEvent } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import Pagination from "@/components/Pagination";

interface AdminUser {
  _id: string;
  fullName: string;
  email: string;
}

interface SalaryLog {
  _id: string;
  amount: number;
  totalPaid: number;
  note: string;
  recipients: { fullName: string; email: string }[];
  sentBy: { fullName: string };
  createdAt: string;
}

export default function AdminSalaryPage() {
  const [tab, setTab] = useState<"send" | "history">("send");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [success, setSuccess] = useState("");
  const [page, setPage] = useState(1);

  const { data } = useQuery<{ users: AdminUser[] }>({
    queryKey: ["adminUsersForSalary", search],
    queryFn: async () => (await apiClient.get(`/admin/users?search=${encodeURIComponent(search)}&limit=50`)).data,
  });

  const mutation = useMutation({
    mutationFn: () =>
      apiClient.post("/admin/salary", { userIds: selectedIds, amount: parseFloat(amount), note }),
    onSuccess: (res) => {
      setSuccess(res.data.message);
      setSelectedIds([]);
      setAmount("");
      setNote("");
    },
  });

  const { data: history } = useQuery<{ logs: SalaryLog[]; page: number; totalPages: number }>({
    queryKey: ["salaryHistory", page],
    queryFn: async () => (await apiClient.get(`/admin/salary/history?page=${page}&limit=20`)).data,
    enabled: tab === "history",
  });

  const toggleUser = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSuccess("");
    if (selectedIds.length === 0) return;
    mutation.mutate();
  };

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Salary</h1>

      <div className="flex bg-slate-100 rounded-xl p-1 mb-4">
        <button
          onClick={() => setTab("send")}
          className={`flex-1 py-2 rounded-lg text-sm font-medium ${tab === "send" ? "bg-white shadow-sm" : "text-slate-500"}`}
        >
          Send
        </button>
        <button
          onClick={() => setTab("history")}
          className={`flex-1 py-2 rounded-lg text-sm font-medium ${tab === "history" ? "bg-white shadow-sm" : "text-slate-500"}`}
        >
          History
        </button>
      </div>

      {tab === "send" ? (
        <>
          {success && (
            <div className="bg-green-50 text-green-600 text-sm rounded-lg px-3 py-2.5 mb-4">{success}</div>
          )}

          <form onSubmit={handleSubmit}>
            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Amount per user (USD)</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm"
              required
            />

            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Note (optional)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm"
            />

            <label className="text-xs font-medium text-slate-500 mb-1.5 block">
              Select Users ({selectedIds.length} selected)
            </label>
            <input
              type="text"
              placeholder="Search users"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 mb-2 text-sm"
            />

            <div className="bg-white rounded-2xl border border-slate-100 max-h-64 overflow-y-auto mb-6">
              {data?.users.map((u) => (
                <label
                  key={u._id}
                  className="flex items-center gap-3 p-3 border-b border-slate-50 last:border-0 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(u._id)}
                    onChange={() => toggleUser(u._id)}
                    className="w-4 h-4"
                  />
                  <div>
                    <p className="text-sm text-slate-800">{u.fullName}</p>
                    <p className="text-xs text-slate-400">{u.email}</p>
                  </div>
                </label>
              ))}
            </div>

            <button
              type="submit"
              disabled={mutation.isPending || selectedIds.length === 0}
              className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
            >
              {mutation.isPending ? "Sending..." : `Send to ${selectedIds.length} User(s)`}
            </button>
          </form>
        </>
      ) : (
        <>
          {history?.logs.length === 0 && <p className="text-slate-400 text-sm">No salary payments yet</p>}
          {history?.logs.map((log) => (
            <div key={log._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
              <div className="flex justify-between items-start mb-1">
                <p className="font-semibold text-slate-900">${log.amount.toFixed(2)} per user</p>
                <p className="text-xs text-slate-400">{log.recipients.length} recipients</p>
              </div>
              <p className="text-xs text-slate-500">Total: ${log.totalPaid.toFixed(2)}</p>
              {log.note && <p className="text-xs text-slate-400 mt-1">{log.note}</p>}
              <p className="text-xs text-slate-300 mt-1">
                By {log.sentBy?.fullName} · {new Date(log.createdAt).toLocaleString()}
              </p>
            </div>
          ))}
          {history && <Pagination page={history.page} totalPages={history.totalPages} onPageChange={setPage} />}
        </>
      )}
    </div>
  );
}