"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { useAuthStore } from "@/store/authStore";
import PushToggle from "@/components/PushToggle";

interface Revenue {
  view: "full" | "net";
  totalRevenue: number;
  gatewayFee: number;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isMainAdmin = user?.role === "main_admin";

  const { data: withdrawals } = useQuery<unknown[]>({
    queryKey: ["adminPendingWithdrawals", ""],
    queryFn: async () => (await apiClient.get("/admin/withdrawals/pending")).data,
  });

  const { data: kycCount } = useQuery<{ total: number }>({
    queryKey: ["adminPendingKyc", "count"],
    queryFn: async () => (await apiClient.get("/admin/kyc/pending-count")).data,
  });

  const { data: underpaid } = useQuery<unknown[]>({
    queryKey: ["adminUnderpaid"],
    queryFn: async () => (await apiClient.get("/admin/deposits/underpaid")).data,
    enabled: isMainAdmin,
  });

  const { data: revenue } = useQuery<Revenue>({
    queryKey: ["adminRevenue"],
    queryFn: async () => (await apiClient.get("/admin/revenue")).data,
  });

  const stats = [
    { label: "Pending Withdrawals", value: withdrawals?.length ?? "..." },
    { label: "Pending Verification", value: kycCount?.total ?? "..." },
    ...(isMainAdmin ? [{ label: "Deposits To Review", value: underpaid?.length ?? "..." }] : []),
  ];

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Dashboard</h1>

      <PushToggle />

      <div className={`grid gap-3 mb-4 ${stats.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {stats.map((s) => (
          <div key={s.label} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
            <p className="text-2xl font-bold text-slate-900">{s.value}</p>
            <p className="text-xs text-slate-400 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {revenue && isMainAdmin && (
        <button
          onClick={() => router.push("/admin/revenue")}
          className="w-full text-left bg-gradient-to-br from-blue-600 to-blue-500 text-white rounded-2xl p-5"
        >
          <p className="text-sm opacity-80 mb-1">Total Revenue</p>
          <p className="text-3xl font-bold mb-4">${revenue.totalRevenue.toFixed(2)}</p>
          <div className="border-t border-white/20 pt-3 flex justify-between items-end">
            <div>
              <p className="text-xs opacity-70">Gateway Cost</p>
              <p className="text-lg font-semibold">${revenue.gatewayFee.toFixed(2)}</p>
            </div>
            <span className="text-xs opacity-80 underline">Manage →</span>
          </div>
        </button>
      )}

      {revenue && !isMainAdmin && (
        <div className="bg-gradient-to-br from-blue-600 to-blue-500 text-white rounded-2xl p-5">
          <p className="text-sm opacity-80 mb-1">Net Revenue</p>
          <p className="text-3xl font-bold mb-4">${revenue.totalRevenue.toFixed(2)}</p>
          <div className="border-t border-white/20 pt-3">
            <p className="text-xs opacity-70">Gateway Cost</p>
            <p className="text-lg font-semibold">${revenue.gatewayFee.toFixed(2)}</p>
          </div>
        </div>
      )}
    </div>
  );
}