"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import Pagination from "@/components/Pagination";

interface LevelCount {
  level: number;
  label: string;
  min: number;
  count: number;
}

interface Achievement {
  _id: string;
  achievedAt: string;
  user: {
    _id: string;
    uid: string;
    fullName?: string;
    username?: string;
    email: string;
    phone?: string;
    level: number;
    qualifyingReferralCount: number;
  };
}

const LEVEL_NUMBERS = [1, 2, 3, 4, 5, 6, 7];

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });

export default function AdminLevelsPage() {
  const [level, setLevel] = useState(1);
  const [page, setPage] = useState(1);

  const { data: levels } = useQuery<LevelCount[]>({
    queryKey: ["adminLevelCounts"],
    queryFn: async () => (await apiClient.get("/admin/levels")).data,
    refetchInterval: 30000,
  });

  const { data, isLoading } = useQuery<{ items: Achievement[]; total: number; page: number; totalPages: number }>({
    queryKey: ["adminLevelList", level, page],
    queryFn: async () => (await apiClient.get(`/admin/levels/${level}?page=${page}&limit=20`)).data,
  });

  const selected = levels?.find((l) => l.level === level);

  const changeLevel = (n: number) => {
    setLevel(n);
    setPage(1);
  };

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Levels</h1>

      {/* 7 tabs ek screen mein fit nahi hote, isliye horizontal scroll */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 mb-4">
        {LEVEL_NUMBERS.map((n) => {
          const count = levels?.find((l) => l.level === n)?.count;
          const active = n === level;
          return (
            <button
              key={n}
              type="button"
              onClick={() => changeLevel(n)}
              className={`shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition ${
                active ? "bg-blue-600 text-white" : "bg-white text-slate-500 border border-slate-200"
              }`}
            >
              Level {n}
              {count !== undefined && (
                <span
                  className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] inline-flex items-center justify-center ${
                    active ? "bg-white/25 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {selected && (
        <p className="text-xs text-slate-400 mb-4">
          Users who reached {selected.label} (requires {selected.min}+ qualifying referrals). Newest first.
        </p>
      )}

      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && data?.items.length === 0 && (
        <p className="text-slate-400 text-sm">No user has reached Level {level} yet</p>
      )}

      {data?.items.map((a) => (
        <div key={a._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
          <div className="flex justify-between items-start gap-3">
            <div className="min-w-0">
              {a.user.fullName && <p className="font-semibold text-slate-900 truncate">{a.user.fullName}</p>}
              <p className="text-xs text-blue-600 font-mono">UID: {a.user.uid}</p>
              <p className="text-xs text-slate-400 truncate">{a.user.email}</p>
              {a.user.phone && <p className="text-xs text-slate-400">{a.user.phone}</p>}
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs font-medium text-slate-700">{formatDate(a.achievedAt)}</p>
              <p className="text-xs text-slate-400">{formatTime(a.achievedAt)}</p>
            </div>
          </div>
          <div className="flex justify-between text-xs mt-3 pt-3 border-t border-slate-50">
            <span className="text-slate-400">Currently Level {a.user.level}</span>
            <span className="text-slate-400">{a.user.qualifyingReferralCount} qualifying referrals</span>
          </div>
        </div>
      ))}

      {data && <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />}
    </div>
  );
}