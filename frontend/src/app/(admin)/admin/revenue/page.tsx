"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { useAuthStore } from "@/store/authStore";
import { BackIcon } from "@/components/icons";

interface Revenue {
  view: "full" | "net";
  totalRevenue: number;
  gatewayFee: number;
  resetAt: string;
}

export default function AdminRevenuePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isMainAdmin = user?.role === "main_admin";
  const [confirming, setConfirming] = useState(false);

  const { data: revenue, isLoading } = useQuery<Revenue>({
    queryKey: ["adminRevenue"],
    queryFn: async () => (await apiClient.get("/admin/revenue")).data,
  });

  const reset = useMutation({
    mutationFn: () => apiClient.post("/admin/revenue/reset"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["adminRevenue"] });
      setConfirming(false);
    },
  });

  if (!isMainAdmin) {
    return (
      <div className="p-4">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => router.back()} className="text-slate-600">
            <BackIcon />
          </button>
          <h1 className="text-lg font-semibold">Revenue</h1>
        </div>
        <p className="text-slate-400 text-sm">Only Main Admin can access this page.</p>
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="text-slate-600">
          <BackIcon />
        </button>
        <h1 className="text-lg font-semibold">Revenue</h1>
      </div>

      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}

      {revenue && (
        <>
          <div className="bg-gradient-to-br from-blue-600 to-blue-500 text-white rounded-2xl p-5 mb-4">
            <p className="text-sm opacity-80 mb-1">
              {revenue.view === "full" ? "Total Revenue (Main Admin view)" : "Net Revenue (your view)"}
            </p>
            <p className="text-3xl font-bold mb-4">${revenue.totalRevenue.toFixed(2)}</p>
            <div className="border-t border-white/20 pt-3">
              <p className="text-xs opacity-70">Gateway Cost</p>
              <p className="text-lg font-semibold">${revenue.gatewayFee.toFixed(2)}</p>
            </div>
          </div>

          <p className="text-xs text-slate-400 mb-6">
            Counting deposits since{" "}
            {new Date(revenue.resetAt).getTime() === 0 ? "the beginning" : new Date(revenue.resetAt).toLocaleString()}
          </p>

          <div className="bg-amber-50 rounded-2xl p-4 mb-4">
            <p className="text-sm font-semibold text-amber-700 mb-1">Reset Revenue Counter</p>
            <p className="text-xs text-amber-700 mb-3">
              This does not delete or change any deposit, balance, or transaction — it only moves
              the starting point to right now. Revenue, gateway cost and the dashboard&apos;s
              withdrawn amounts (withdrawn today and the cash flow chart) all start again from
              zero. Both the Main Admin view and every Manager&apos;s view use this same starting
              point, so resetting it affects both at once.
            </p>

            {!confirming ? (
              <button onClick={() => setConfirming(true)} className="w-full bg-amber-600 text-white text-sm font-medium py-2.5 rounded-xl">
                Reset Revenue Counter
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-medium text-amber-800">Are you sure? This cannot be undone.</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => reset.mutate()}
                    disabled={reset.isPending}
                    className="flex-1 bg-amber-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
                  >
                    {reset.isPending ? "Resetting..." : "Yes, Reset Now"}
                  </button>
                  <button onClick={() => setConfirming(false)} className="flex-1 bg-white text-slate-600 text-sm font-medium py-2.5 rounded-xl border border-amber-200">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}