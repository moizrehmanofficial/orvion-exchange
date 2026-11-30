"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { useAuthStore } from "@/store/authStore";
import PushToggle from "@/components/PushToggle";
import CountUp from "@/components/halo/CountUp";
import Rings from "@/components/halo/Rings";
import CashflowChart from "@/components/halo/CashflowChart";
import HIcon from "@/components/halo/HIcon";
import { islandToast } from "@/components/halo/Island";
import { apiErrorMessage } from "@/lib/apiError";

interface Stats {
  totalUsers: number;
  newUsersToday: number;
  pendingWithdrawals: number;
  pendingKyc: number;
  withdrawals: { processedToday: number; amountToday: number; pending: number };
  kyc: { reviewedToday: number; pending: number };
  deposits?: { amountToday: number; confirmedToday: number; totalToday: number; underpaid: number };
}

interface Withdrawal {
  _id: string;
  amount: number;
  fee: number;
  netAmount: number;
  note: string;
  createdAt: string;
  userId: { uid: string; fullName: string; email: string };
}

interface Revenue {
  view: "full" | "net";
  totalRevenue: number;
  gatewayFee: number;
}

const money = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money0 = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const ratio = (done: number, pending: number) => (done + pending > 0 ? done / (done + pending) : 0);

function greet() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function ConfirmDialog({
  w,
  mode,
  onClose,
}: {
  w: Withdrawal;
  mode: "approve" | "reject";
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const run = useMutation({
    mutationFn: () =>
      mode === "approve"
        ? apiClient.post(`/admin/withdrawals/${w._id}/approve`)
        : apiClient.post(`/admin/withdrawals/${w._id}/reject`, { reason: reason.trim() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["adminPendingWithdrawals"] });
      queryClient.invalidateQueries({ queryKey: ["adminDashStats"] });
      islandToast({
        text: mode === "approve" ? `Approved · ${money(w.amount)}` : `Rejected · ${money(w.amount)} refunded`,
        tone: mode === "approve" ? "var(--green)" : "var(--amber)",
      });
      onClose();
    },
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  return (
    <div className="h-modal-back" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="h-modal glass" role="dialog" aria-modal="true">
        <h3>{mode === "approve" ? "Approve withdrawal" : "Reject withdrawal"}</h3>
        <p>{w.userId?.fullName} · UID {w.userId?.uid}</p>

        <div className="h-mrow"><span>Requested</span><span>{money(w.amount)}</span></div>
        <div className="h-mrow"><span>Fee</span><span>{money(w.fee)}</span></div>
        <div className="h-mrow"><span>Send to user</span><span>{money(w.netAmount)}</span></div>
        <div className="h-mrow"><span>Destination</span><span>{w.note}</span></div>

        {mode === "approve" ? (
          <div className="h-warn" style={{ marginTop: 12 }}>
            Send {money(w.netAmount)} from your wallet first, then press Approve. Approving does not send any crypto by itself.
          </div>
        ) : (
          <div style={{ marginTop: 12 }}>
            <input
              className="h-inp"
              placeholder="Reason (shown to the user)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
            />
            <p style={{ margin: 0, fontSize: 12 }}>The full amount is refunded to the user&apos;s Funding Wallet.</p>
          </div>
        )}

        {error && <div className="h-err">{error}</div>}

        <div className="h-mf">
          <button className="hbtn" onClick={onClose}>Cancel</button>
          <button
            className={`hbtn ${mode === "approve" ? "primary" : "fill-danger"}`}
            disabled={run.isPending}
            onClick={() => {
              setError("");
              run.mutate();
            }}
          >
            {run.isPending ? "Working..." : mode === "approve" ? "Confirm approve" : "Confirm reject"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isMainAdmin = user?.role === "main_admin";
  const [dialog, setDialog] = useState<{ w: Withdrawal; mode: "approve" | "reject" } | null>(null);

  const { data: stats } = useQuery<Stats>({
    queryKey: ["adminDashStats"],
    queryFn: async () => (await apiClient.get("/admin/dashboard/stats")).data,
    refetchInterval: 30000,
  });

  const { data: pending, isLoading: pendingLoading } = useQuery<Withdrawal[]>({
    queryKey: ["adminPendingWithdrawals", ""],
    queryFn: async () => (await apiClient.get("/admin/withdrawals/pending")).data,
  });

  const { data: revenue } = useQuery<Revenue>({
    queryKey: ["adminRevenue"],
    queryFn: async () => (await apiClient.get("/admin/revenue")).data,
  });

  const first = (user?.fullName || "").trim().split(/\s+/)[0] || "there";
  const dateLine = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  const kpis = [
    { label: "Total users", node: <CountUp value={stats?.totalUsers ?? 0} /> },
    { label: "New today", node: <CountUp value={stats?.newUsersToday ?? 0} /> },
    ...(isMainAdmin && stats?.deposits
      ? [{ label: "Deposits today", node: <CountUp value={stats.deposits.amountToday} format={money0} /> }]
      : []),
    { label: "Withdrawn today", node: <CountUp value={stats?.withdrawals.amountToday ?? 0} format={money0} /> },
    { label: "Pending withdrawals", node: <CountUp value={stats?.pendingWithdrawals ?? 0} /> },
    { label: "Pending verification", node: <CountUp value={stats?.pendingKyc ?? 0} /> },
  ];

  const rings = [
    { r: 62, color: "#ff375f", value: ratio(stats?.withdrawals.processedToday ?? 0, stats?.withdrawals.pending ?? 0) },
    { r: 47, color: "#30d158", value: ratio(stats?.kyc.reviewedToday ?? 0, stats?.kyc.pending ?? 0) },
    ...(stats?.deposits
      ? [{ r: 32, color: "#40c8e0", value: stats.deposits.totalToday ? stats.deposits.confirmedToday / stats.deposits.totalToday : 0 }]
      : []),
  ];

  return (
    <div>
      <header className="h-ph">
        <div>
          <h1>{greet()}, {first}</h1>
          <p>
            {dateLine} · {stats ? `${stats.pendingWithdrawals} withdrawals and ${stats.pendingKyc} verifications waiting` : "Loading..."}
          </p>
        </div>
      </header>

      <div className="h-kpis h-stg">
        {kpis.map((k) => (
          <div key={k.label} className="h-kpi glass">
            <small>{k.label}</small>
            <b>{k.node}</b>
          </div>
        ))}
      </div>

      <div className="h-grid h-stg">
        <section className="h-card glass">
          <div className="h-card-h">
            <div>
              <h3>Today</h3>
              <p>Close your rings</p>
            </div>
          </div>
          <div className="h-rings">
            <Rings items={rings} />
            <div className="h-rl">
              <div style={{ "--c": "#ff375f" } as React.CSSProperties}>
                <small>Withdrawals processed</small>
                <b>{stats?.withdrawals.processedToday ?? 0}</b> <em>/ {(stats?.withdrawals.processedToday ?? 0) + (stats?.withdrawals.pending ?? 0)}</em>
              </div>
              <div style={{ "--c": "#30d158" } as React.CSSProperties}>
                <small>Verifications reviewed</small>
                <b>{stats?.kyc.reviewedToday ?? 0}</b> <em>/ {(stats?.kyc.reviewedToday ?? 0) + (stats?.kyc.pending ?? 0)}</em>
              </div>
              {stats?.deposits && (
                <div style={{ "--c": "#40c8e0" } as React.CSSProperties}>
                  <small>Deposits confirmed</small>
                  <b>{stats.deposits.confirmedToday}</b> <em>/ {stats.deposits.totalToday}</em>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="h-card glass">
          <div className="h-card-h">
            <div>
              <h3>Approval queue</h3>
              <p>Oldest withdrawals first</p>
            </div>
            <div style={{ display: "flex", gap: 14 }}>
              <button className="h-link" onClick={() => router.push("/admin/kyc")}>
                Verification ({stats?.pendingKyc ?? 0})
              </button>
              <button className="h-link" onClick={() => router.push("/admin/withdrawals")}>All</button>
            </div>
          </div>

          {pendingLoading && <p className="h-empty">Loading...</p>}
          {!pendingLoading && pending?.length === 0 && <p className="h-empty">Nothing waiting for approval</p>}

          {pending?.slice(0, 6).map((w) => (
            <div key={w._id} className="h-q">
              <div className="h-q-main">
                <b>{w.userId?.fullName}</b>
                <small>UID {w.userId?.uid} · {new Date(w.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</small>
              </div>
              <span className="h-q-amt">{money(w.amount)}</span>
              <button className="hbtn sm primary" onClick={() => setDialog({ w, mode: "approve" })} aria-label="Approve">
                <HIcon name="check" size={13} />
              </button>
              <button className="hbtn sm danger" onClick={() => setDialog({ w, mode: "reject" })} aria-label="Reject">
                <HIcon name="x" size={13} />
              </button>
            </div>
          ))}
        </section>
      </div>

      <div style={{ marginBottom: 14 }} className="h-stg">
        <CashflowChart isMainAdmin={isMainAdmin} />
      </div>

      {revenue && (
        <div style={{ marginBottom: 14 }}>
          <button
            className={`h-rev${isMainAdmin ? "" : " static"}`}
            onClick={isMainAdmin ? () => router.push("/admin/revenue") : undefined}
          >
            <p style={{ margin: 0, fontSize: 13, opacity: 0.8 }}>{isMainAdmin ? "Total revenue" : "Net revenue"}</p>
            <p style={{ margin: "4px 0 14px", fontSize: 32, fontWeight: 700 }}>
              <CountUp value={revenue.totalRevenue} format={money} />
            </p>
            <div style={{ borderTop: "1px solid rgba(255,255,255,.25)", paddingTop: 10, display: "flex", justifyContent: "space-between" }}>
              <span>
                <small style={{ display: "block", opacity: 0.7, fontSize: 11 }}>Gateway cost</small>
                <b>{money(revenue.gatewayFee)}</b>
              </span>
              {isMainAdmin && <span style={{ fontSize: 12, opacity: 0.85, alignSelf: "flex-end" }}>Manage</span>}
            </div>
          </button>
        </div>
      )}

      <PushToggle />

      {dialog && <ConfirmDialog w={dialog.w} mode={dialog.mode} onClose={() => setDialog(null)} />}
    </div>
  );
}