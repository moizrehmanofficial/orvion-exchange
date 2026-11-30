"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { fmtAmount, fmtDateTime, truncateMiddle } from "@/lib/format";
import { Page, Icon, InfoRow, StatusPill, FilterPills, ListState, Button, toast, PillTone } from "@/components/ui";

interface Withdrawal {
  _id: string;
  amount: number;
  fee: number;
  netAmount: number;
  status: string;
  note: string;
  createdAt: string;
}

const PAGE_SIZE = 10;

const STATUS: Record<string, { label: string; tone: PillTone }> = {
  pending: { label: "Pending review", tone: "warning" },
  approved: { label: "Completed", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Completed" },
  { key: "rejected", label: "Rejected" },
];

/** The backend stores "To TRC20: <address> | Rejected: <reason>" in the note */
const parseNote = (note = "") => {
  const to = /To (\w+): ([^\s|]+)/.exec(note);
  const rejected = /Rejected: (.+)$/.exec(note);
  return { network: to?.[1], address: to?.[2], reason: rejected?.[1]?.trim() };
};

function WithdrawalCard({ w }: { w: Withdrawal }) {
  const s = STATUS[w.status] || { label: w.status, tone: "neutral" as PillTone };
  const { network, address, reason } = parseNote(w.note);

  const copy = async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      toast.success("Address copied");
    } catch {
      toast.error("Could not copy the address");
    }
  };

  return (
    <div className="bg-card rounded-card p-4 mb-3">
      <div className="flex items-center justify-between mb-2">
        <p className="num text-[18px] font-bold text-ink">
          {fmtAmount(w.amount)} <span className="text-[13px] font-medium text-ink-2">USDT</span>
        </p>
        <StatusPill tone={s.tone}>{s.label}</StatusPill>
      </div>
      <InfoRow label="Fee" value={`${fmtAmount(w.fee)} USDT`} />
      <InfoRow label="Received" value={`${fmtAmount(w.netAmount)} USDT`} />
      {network && <InfoRow label="Network" value={network} />}
      {address && (
        <InfoRow
          label="Address"
          value={
            <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 font-mono text-[12px]" aria-label="Copy address">
              {truncateMiddle(address, 8, 6)}
              <Icon name="copy" size={15} className="text-primary" />
            </button>
          }
        />
      )}
      <InfoRow label="Time" value={fmtDateTime(w.createdAt)} />
      {w.status === "rejected" && (
        <p className="text-[12px] text-danger bg-danger-tint rounded-field px-3 py-2 mt-2">
          Reason: {reason || "No reason given"}. The amount was returned to your funding wallet.
        </p>
      )}
    </div>
  );
}

export default function WithdrawalRecordsPage() {
  const [filter, setFilter] = useState("all");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const { data, isLoading, isError, refetch } = useQuery<Withdrawal[]>({
    queryKey: ["myWithdrawals"],
    queryFn: async () => (await apiClient.get("/withdrawal")).data,
  });

  const list = (data || []).filter((w) => filter === "all" || w.status === filter);

  return (
    <Page title="Withdrawal records" backHref="/assets">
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
        empty={{ title: "No withdrawals yet", description: filter === "all" ? undefined : "Nothing with this status." }}
      >
        {list.slice(0, visible).map((w) => (
          <WithdrawalCard key={w._id} w={w} />
        ))}
        {visible < list.length && (
          <Button variant="secondary" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
            Load more
          </Button>
        )}
      </ListState>
    </Page>
  );
}
