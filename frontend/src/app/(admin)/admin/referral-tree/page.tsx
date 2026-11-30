"use client";

import { useState, useRef, FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { toPng } from "html-to-image";
import { apiClient } from "@/lib/apiClient";
import { SearchIcon, DownloadIcon } from "@/components/icons";
import ReferralTreeNode, { type TreeNodeData } from "@/components/ReferralTreeNode";
import { useAuthStore } from "@/store/authStore";
import { apiErrorMessage } from "@/lib/apiError";

interface TreeData {
  tree: TreeNodeData;
  totalTeamSize: number;
}

export default function AdminReferralTreePage() {
  // React requires every hook to run on every render, so they all come before the role check
  const currentUser = useAuthStore((s) => s.user);
  const [search, setSearch] = useState("");
  const treeRef = useRef<HTMLDivElement>(null);

  const mutation = useMutation({
    mutationFn: () => apiClient.get<TreeData>(`/admin/referral-tree?search=${encodeURIComponent(search)}`),
  });

  if (currentUser?.role !== "main_admin") {
    return (
      <div className="p-4">
        <p className="text-slate-400 text-sm">Only Main Admin can access this page.</p>
      </div>
    );
  }

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    if (search.trim()) mutation.mutate();
  };

  const handleDownload = async () => {
    if (!treeRef.current) return;
    const dataUrl = await toPng(treeRef.current, { backgroundColor: "#f8fafc", pixelRatio: 2 });
    const link = document.createElement("a");
    link.download = `referral-tree-${search}.png`;
    link.href = dataUrl;
    link.click();
  };

  const treeData = mutation.data?.data;

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Referral Tree</h1>

      <form onSubmit={handleSearch} className="flex gap-2 mb-4">
        <div className="relative flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
            <SearchIcon />
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by email or referral code"
            className="w-full border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={mutation.isPending}
          className="bg-blue-600 text-white text-sm font-medium px-4 rounded-xl disabled:opacity-50"
        >
          {mutation.isPending ? "..." : "Search"}
        </button>
      </form>

      {mutation.isError && (
        <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-4">
          {apiErrorMessage(mutation.error, "User not found")}
        </div>
      )}

      {treeData && (
        <>
          <div className="flex justify-between items-center mb-3">
            <p className="text-sm text-slate-500">
              Total team size: <span className="font-semibold text-slate-800">{treeData.totalTeamSize}</span>
            </p>
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 text-blue-600 text-sm font-medium"
            >
              <DownloadIcon /> Download
            </button>
          </div>

          <div ref={treeRef} className="bg-slate-50 rounded-2xl p-3">
            <ReferralTreeNode node={treeData.tree} isRoot />
          </div>
        </>
      )}
    </div>
  );
}