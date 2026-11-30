"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { ChevronRightIcon, CopySmallIcon } from "@/components/icons";
import Pagination from "@/components/Pagination";

interface FullUser {
  _id: string;
  uid: string;
  fullName: string;
  username: string;
  email: string;
  fundingBalance: number;
  tradingBalance: number;
  isBanned: boolean;
  tradeEarnings: number;
  referralEarnings: number;
}

interface ReadonlyUser {
  _id: string;
  uid: string;
  email: string;
  phone?: string;
  fundingBalance: number;
  tradingBalance: number;
  totalWithdrawal: number;
  tradeEarnings: number;
  referralEarnings: number;
}

export default function AdminUsersPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [copiedUid, setCopiedUid] = useState("");

  const { data, isLoading } = useQuery<{
    view: "full" | "readonly";
    users: (FullUser | ReadonlyUser)[];
    page: number;
    totalPages: number;
  }>({
    queryKey: ["adminUsers", search, page],
    queryFn: async () => (await apiClient.get(`/admin/users?search=${encodeURIComponent(search)}&page=${page}&limit=20`)).data,
  });

  const isReadonly = data?.view === "readonly";

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleCopyUid = (uid: string) => {
    navigator.clipboard.writeText(uid);
    setCopiedUid(uid);
    setTimeout(() => setCopiedUid(""), 1500);
  };

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Users</h1>

      <input
        type="text"
        placeholder="Search by UID, username, email, or phone"
        value={search}
        onChange={(e) => handleSearchChange(e.target.value)}
        className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 mb-4 text-sm"
      />

      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}

      {isReadonly
        ? (data?.users as ReadonlyUser[])?.map((u) => (
            <div key={u._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
              <div className="flex items-center gap-2 mb-1">
                <p className="text-xs text-blue-600 font-mono">UID: {u.uid}</p>
                <button onClick={() => handleCopyUid(u.uid)} className="text-slate-300">
                  <CopySmallIcon />
                </button>
                {copiedUid === u.uid && <span className="text-xs text-green-600">Copied!</span>}
              </div>
              <p className="text-sm text-slate-800">{u.email}</p>
              <p className="text-xs text-slate-400 mb-2">{u.phone || "No phone"}</p>
              <div className="flex justify-between text-sm py-0.5">
                <span className="text-slate-400">Funding Balance</span>
                <span className="font-medium">${u.fundingBalance.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm py-0.5">
                <span className="text-slate-400">Trading Balance</span>
                <span className="font-medium">${u.tradingBalance.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm py-0.5">
                <span className="text-slate-400">Total Withdrawn</span>
                <span className="font-medium">${u.totalWithdrawal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm py-0.5">
                <span className="text-slate-400">Trade Earnings</span>
                <span className="font-medium text-green-600">${u.tradeEarnings.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm py-0.5">
                <span className="text-slate-400">Referral Earnings</span>
                <span className="font-medium text-green-600">${u.referralEarnings.toFixed(2)}</span>
              </div>
            </div>
          ))
        : (data?.users as FullUser[])?.map((u) => (
            <button
              key={u._id}
              onClick={() => router.push(`/admin/users/${u._id}`)}
              className="w-full text-left bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3"
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <p className="font-semibold text-slate-900">{u.fullName}</p>
                  <p className="text-xs text-blue-600 font-mono">UID: {u.uid}</p>
                  <p className="text-xs text-slate-400">@{u.username} · {u.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  {u.isBanned && (
                    <span className="text-xs bg-red-50 text-red-600 px-2 py-1 rounded-full">Banned</span>
                  )}
                  <ChevronRightIcon />
                </div>
              </div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-slate-400">Funding / Trading</span>
                <span className="font-medium">
                  ${u.fundingBalance.toFixed(2)} / ${u.tradingBalance.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Trade Earnings / Referral Earnings</span>
                <span className="font-medium text-green-600">
                  ${u.tradeEarnings.toFixed(2)} / ${u.referralEarnings.toFixed(2)}
                </span>
              </div>
            </button>
          ))}

      {data && <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />}
    </div>
  );
}