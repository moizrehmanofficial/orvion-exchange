"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { fmtAmount, fmtDateTime } from "@/lib/format";
import { Page, InfoRow, StatusPill, FilterPills, ListState, Button, PillTone } from "@/components/ui";

interface Deposit {
  _id: string;
  amount: number;
  status: string;
  network?: string;
  note?: string;
  createdAt: string;
}

const PAGE_SIZE = 10;

const statusOf = (d: Deposit): { label: string; tone: PillTone } => {
  switch (d.status) {
    case "approved":
      return { label: "Confirmed", tone: "success" };
    case "completed":
      return { label: "Credited", tone: "success" };
    case "pending":
      return { label: "Pending", tone: "warning" };
    case "underpaid":
      return { label: "Under review", tone: "warning" };
    case "rejected":
      if (d.note?.includes("Cancelled by user")) return { label: "Cancelled", tone: "neutral" };
      if (d.note?.includes("Expired")) return { label: "Expired", tone: "neutral" };
      return { label: "Failed", tone: "danger" };
    default:
      return { label: d.status, tone: "neutral" };
  }
};

/** Bonus rows have no network: show what they are instead */
const typeOf = (d: Deposit) => {
  if (d.note?.startsWith("Welcome bonus")) return "Welcome bonus";
  if (d.note?.startsWith("Referral bonus")) return "Referral bonus";
  return d.network ? `Deposit · ${d.network}` : "Deposit";
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "done", label: "Confirmed" },
];

export default function DepositRecordsPage() {
  const [filter, setFilter] = useState("all");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const { data, isLoading, isError, refetch } = useQuery<Deposit[]>({
    queryKey: ["myDeposits"],
    queryFn: async () => (await apiClient.get("/deposit")).data,
    refetchInterval: 10000,
  });

  const list = (data || []).filter((d) =>
    filter === "all"
      ? true
      : filter === "pending"
        ? d.status === "pending" || d.status === "underpaid"
        : d.status === "approved" || d.status === "completed"
  );

  return (
    <Page title="Deposit records" backHref="/assets">
      <div className="mb-4">
        <FilterPills
          options={FILTERS}
          active={filter}
          onChange={(k) => {
            setFilter(k);
            setVisible(PAGE_SIZE);
          }}
        />
      </div>

      <ListState
        isLoading={isLoading}
        isError={isError && !data}
        onRetry={() => refetch()}
        isEmpty={list.length === 0}
        empty={{ title: "No deposits yet", description: "Your deposits and bonuses will appear here." }}
      >
        {list.slice(0, visible).map((d) => {
          const s = statusOf(d);
          return (
            <div key={d._id} className="bg-card rounded-card p-4 mb-3">
              <div className="flex items-center justify-between mb-1.5">
                <p className="num text-[18px] font-bold text-ink">
                  +{fmtAmount(d.amount)} <span className="text-[13px] font-medium text-ink-2">USDT</span>
                </p>
                <StatusPill tone={s.tone}>{s.label}</StatusPill>
              </div>
              <InfoRow label="Type" value={typeOf(d)} />
              <InfoRow label="Time" value={fmtDateTime(d.createdAt)} />
            </div>
          );
        })}
        {visible < list.length && (
          <Button variant="secondary" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
            Load more
          </Button>
        )}
      </ListState>
    </Page>
  );
}
