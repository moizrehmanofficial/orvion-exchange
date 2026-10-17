"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { useAuthStore } from "@/store/authStore";
import Pagination from "@/components/Pagination";

interface AdminLogEntry {
  _id: string;
  adminId: { fullName: string; email: string };
  action: string;
  targetModel?: string;
  targetId?: string;
  details?: string;
  createdAt: string;
}

export default function AdminLogsPage() {
  const currentUser = useAuthStore((s) => s.user);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery<{ logs: AdminLogEntry[]; page: number; totalPages: number }>({
    queryKey: ["adminLogs", page],
    queryFn: async () => (await apiClient.get(`/admin/logs?page=${page}&limit=20`)).data,
  });

  if (currentUser?.role !== "main_admin") {
    return (
      <div className="p-4">
        <p className="text-slate-400 text-sm">Only Main Admin can access this page.</p>
      </div>
    );
  }

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Admin Activity Log</h1>

      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}

      {data?.logs.map((log) => (
        <div key={log._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-2">
          <div className="flex justify-between items-start">
            <p className="text-sm font-medium text-slate-800 capitalize">
              {log.action.replace(/_/g, " ")}
            </p>
            <p className="text-xs text-slate-300">{new Date(log.createdAt).toLocaleString()}</p>
          </div>
          <p className="text-xs text-slate-400 mt-1">By {log.adminId?.fullName}</p>
          {log.details && <p className="text-xs text-slate-500 mt-1">{log.details}</p>}
        </div>
      ))}

      {data && <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />}
    </div>
  );
}