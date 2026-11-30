"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { useAuthStore } from "@/store/authStore";
import TabBar from "@/components/TabBar";
import Pagination from "@/components/Pagination";
import ReviewActions from "@/components/ReviewActions";

interface BasicItem {
  _id: string;
  uid: string;
  fullName: string;
  email: string;
  basicPhone?: string;
  basicCountry?: string;
  basicAddress?: string;
}

interface AdvanceItem {
  _id: string;
  uid: string;
  fullName: string;
  email: string;
  basicFullName?: string;
  basicPhone?: string;
  basicCountry?: string;
  basicAddress?: string;
  cnicFrontUrl: string | null;
  cnicBackUrl: string | null;
  selfieUrl: string | null;
}

interface HistoryItem {
  _id: string;
  uid: string;
  fullName: string;
  email: string;
  basicVerificationStatus: string;
  basicReviewedAt?: string;
  advanceVerificationStatus: string;
  advanceReviewedAt?: string;
}

const PILL: Record<string, string> = {
  none: "bg-slate-100 text-slate-400",
  pending: "bg-orange-50 text-orange-600",
  approved: "bg-green-50 text-green-600",
  rejected: "bg-red-50 text-red-600",
};

function Pill({ label, status }: { label: string; status: string }) {
  return (
    <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${PILL[status] || PILL.none}`}>
      {label}: {status === "none" ? "not submitted" : status}
    </span>
  );
}

function Doc({ src, label }: { src: string | null; label: string }) {
  if (!src) return null;
  return (
    <a href={src} target="_blank" rel="noreferrer" className="block">
      <p className="text-[11px] text-slate-400 mb-1">{label}</p>
      <img src={src} alt={label} className="w-full h-24 object-cover rounded-lg border border-slate-200" />
    </a>
  );
}

function Row({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex justify-between gap-4 text-sm py-1">
      <span className="text-slate-400 shrink-0">{label}</span>
      <span className="font-medium text-right">{value || "-"}</span>
    </div>
  );
}

function BasicTab({ search }: { search: string }) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery<BasicItem[]>({
    queryKey: ["adminPendingKyc", "basic", search],
    queryFn: async () => (await apiClient.get(`/admin/kyc/basic/pending?search=${search}`)).data,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["adminPendingKyc"] });
  const approve = useMutation({
    mutationFn: (id: string) => apiClient.post(`/admin/kyc/basic/${id}/approve`),
    onSuccess: refresh,
  });
  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiClient.post(`/admin/kyc/basic/${id}/reject`, { reason }),
    onSuccess: refresh,
  });

  return (
    <div>
      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && data?.length === 0 && <p className="text-slate-400 text-sm">No pending basic verifications</p>}

      {data?.map((u) => (
        <div key={u._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
          <p className="font-semibold text-slate-900">{u.fullName}</p>
          <p className="text-xs text-blue-600 font-mono">UID: {u.uid}</p>
          <p className="text-xs text-slate-400 mb-3">{u.email}</p>

          <Row label="Phone" value={u.basicPhone} />
          <Row label="Country" value={u.basicCountry} />
          <Row label="Address" value={u.basicAddress} />
          <div className="mb-3" />

          <ReviewActions
            disabled={approve.isPending || reject.isPending}
            onApprove={() => approve.mutate(u._id)}
            onReject={(reason) => reject.mutate({ id: u._id, reason })}
          />
        </div>
      ))}
    </div>
  );
}

function AdvanceTab({ search }: { search: string }) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery<AdvanceItem[]>({
    queryKey: ["adminPendingKyc", "advance", search],
    queryFn: async () => (await apiClient.get(`/admin/kyc/advance/pending?search=${search}`)).data,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["adminPendingKyc"] });
  const approve = useMutation({
    mutationFn: (id: string) => apiClient.post(`/admin/kyc/advance/${id}/approve`),
    onSuccess: refresh,
  });
  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiClient.post(`/admin/kyc/advance/${id}/reject`, { reason }),
    onSuccess: refresh,
  });

  return (
    <div>
      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && data?.length === 0 && <p className="text-slate-400 text-sm">No pending advance verifications</p>}

      {data?.map((u) => (
        <div key={u._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
          <p className="font-semibold text-slate-900">{u.fullName}</p>
          <p className="text-xs text-blue-600 font-mono">UID: {u.uid}</p>
          <p className="text-xs text-slate-400 mb-3">{u.email}</p>

          <div className="bg-slate-50 rounded-xl p-3 mb-3">
            <p className="text-[11px] text-slate-400 mb-1">Approved Basic Verification Data</p>
            <Row label="Name" value={u.basicFullName} />
            <Row label="Phone" value={u.basicPhone} />
            <Row label="Country" value={u.basicCountry} />
            <Row label="Address" value={u.basicAddress} />
          </div>

          <div className="grid grid-cols-3 gap-2 mb-3">
            <Doc src={u.cnicFrontUrl} label="CNIC Front" />
            <Doc src={u.cnicBackUrl} label="CNIC Back" />
            <Doc src={u.selfieUrl} label="Selfie" />
          </div>

          <ReviewActions
            disabled={approve.isPending || reject.isPending}
            onApprove={() => approve.mutate(u._id)}
            onReject={(reason) => reject.mutate({ id: u._id, reason })}
          />
        </div>
      ))}
    </div>
  );
}

function HistoryTab({ search }: { search: string }) {
  const [page, setPage] = useState(1);
  // Go back to page 1 whenever the search changes (React's "adjust state when a prop changes" pattern)
  const [lastSearch, setLastSearch] = useState(search);
  if (search !== lastSearch) {
    setLastSearch(search);
    setPage(1);
  }

  const { data, isLoading } = useQuery<{ users: HistoryItem[]; page: number; totalPages: number }>({
    queryKey: ["adminKycHistory", search, page],
    queryFn: async () => (await apiClient.get(`/admin/kyc/history?search=${search}&page=${page}&limit=20`)).data,
  });

  return (
    <div>
      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && data?.users.length === 0 && <p className="text-slate-400 text-sm">No reviewed verifications yet</p>}

      {data?.users.map((u) => (
        <div key={u._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
          <p className="font-semibold text-slate-900">{u.fullName}</p>
          <p className="text-xs text-blue-600 font-mono">UID: {u.uid}</p>
          <p className="text-xs text-slate-400 mb-3">{u.email}</p>
          <div className="flex flex-wrap gap-2">
            <Pill label="Basic" status={u.basicVerificationStatus} />
            <Pill label="Advance" status={u.advanceVerificationStatus} />
          </div>
        </div>
      ))}

      {data && <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />}
    </div>
  );
}

export default function AdminKycPage() {
  const user = useAuthStore((s) => s.user);
  const isMainAdmin = user?.role === "main_admin";
  const [tab, setTab] = useState("advance");
  const [search, setSearch] = useState("");

  const { data: counts } = useQuery<{ basic: number; advance: number }>({
    queryKey: ["adminPendingKyc", "count"],
    queryFn: async () => (await apiClient.get("/admin/kyc/pending-count")).data,
  });

  const tabs = [
    { key: "advance", label: "Advance", count: counts?.advance },
    ...(isMainAdmin ? [{ key: "history", label: "History" }] : []),
  ];

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Verification</h1>

      <TabBar tabs={tabs} active={tab} onChange={setTab} />

      <input
        type="text"
        placeholder="Search by UID, username, email, or phone"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 mb-4 text-sm"
      />

      {tab === "advance" && <AdvanceTab search={search} />}
      {tab === "history" && isMainAdmin && <HistoryTab search={search} />}
    </div>
  );
}