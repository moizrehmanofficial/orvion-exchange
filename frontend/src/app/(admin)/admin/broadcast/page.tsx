"use client";

import { useState, FormEvent } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import Pagination from "@/components/Pagination";

interface BroadcastLog {
  _id: string;
  title: string;
  message: string;
  createdAt: string;
}

export default function AdminBroadcastPage() {
  const [tab, setTab] = useState<"send" | "history">("send");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [page, setPage] = useState(1);

  const mutation = useMutation({
    mutationFn: () => apiClient.post("/admin/broadcast", { title, message }),
    onSuccess: () => {
      setSuccess(true);
      setTitle("");
      setMessage("");
    },
  });

  const { data: history } = useQuery<{ broadcasts: BroadcastLog[]; page: number; totalPages: number }>({
    queryKey: ["broadcastHistory", page],
    queryFn: async () => (await apiClient.get(`/admin/broadcast/history?page=${page}&limit=20`)).data,
    enabled: tab === "history",
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSuccess(false);
    mutation.mutate();
  };

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Broadcast</h1>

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
            <div className="bg-green-50 text-green-600 text-sm rounded-lg px-3 py-2.5 mb-4">
              Broadcast sent to all users
            </div>
          )}

          <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Scheduled Maintenance"
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm"
              required
            />

            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Message</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              placeholder="Write your message here..."
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-6 text-sm resize-none"
              required
            />

            <button
              type="submit"
              disabled={mutation.isPending}
              className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
            >
              {mutation.isPending ? "Sending..." : "Send to All Users"}
            </button>
          </form>
        </>
      ) : (
        <>
          {history?.broadcasts.length === 0 && (
            <p className="text-slate-400 text-sm">No broadcasts sent yet</p>
          )}
          {history?.broadcasts.map((b) => (
            <div key={b._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
              <p className="font-medium text-slate-800 text-sm">{b.title}</p>
              <p className="text-xs text-slate-500 mt-1">{b.message}</p>
              <p className="text-xs text-slate-300 mt-2">{new Date(b.createdAt).toLocaleString()}</p>
            </div>
          ))}
          {history && <Pagination page={history.page} totalPages={history.totalPages} onPageChange={setPage} />}
        </>
      )}
    </div>
  );
}