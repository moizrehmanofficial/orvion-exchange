"use client";

import { useState, FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { useAuthStore } from "@/store/authStore";
import { CloseIcon } from "@/components/icons";
import TabBar from "@/components/TabBar";
import UserMultiSelect from "@/components/UserMultiSelect";
import { apiErrorMessage } from "@/lib/apiError";

interface Signal {
  _id: string;
  title: string;
  coin: string;
  direction: string;
  durationMinutes: number;
  visibilityMinutes: number;
  visibleUntil: string;
  isActive: boolean;
  followerCount: number;
  targetUserIds: { _id: string; fullName: string; uid: string }[];
}

const TITLE_PRESETS = [
  "Broker Reward Signal",
  "Market Momentum Signal",
  "Breakout Signal",
  "Trend Reversal Signal",
];

function SignalForm({ targeted }: { targeted: boolean }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [coin, setCoin] = useState("BTCUSDT");
  const [direction, setDirection] = useState("buy");
  const [durationMinutes, setDurationMinutes] = useState("5");
  const [visibilityMinutes, setVisibilityMinutes] = useState("15");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const mutation = useMutation({
    mutationFn: () =>
      apiClient.post("/trade/signals", {
        title,
        coin,
        direction,
        durationMinutes: parseInt(durationMinutes),
        visibilityMinutes: parseInt(visibilityMinutes),
        targetUserIds: targeted ? selectedIds : undefined,
      }),
    onSuccess: () => {
      setSuccess(true);
      setTitle("");
      setSelectedIds([]);
      queryClient.invalidateQueries({ queryKey: ["adminSignals"] });
      queryClient.invalidateQueries({ queryKey: ["signals"] });
    },
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess(false);
    if (targeted && selectedIds.length === 0) {
      setError("Please select at least one user");
      return;
    }
    mutation.mutate();
  };

  return (
    <form onSubmit={handleSubmit}>
      {targeted && (
        <p className="text-xs text-slate-400 mb-3">
          Only the users you select will see this signal in their Follow list.
        </p>
      )}
      {success && <div className="bg-green-50 text-green-600 text-sm rounded-lg px-3 py-2.5 mb-4">Signal created successfully</div>}
      {error && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-4">{error}</div>}

      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-4">
        <label className="text-xs font-medium text-slate-500 mb-1.5 block">Title</label>
        <input
          type="text"
          list="signal-title-presets"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Type or pick from the list"
          className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm"
          required
        />
        <datalist id="signal-title-presets">
          {TITLE_PRESETS.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>

        <label className="text-xs font-medium text-slate-500 mb-1.5 block">Coin</label>
        <select value={coin} onChange={(e) => setCoin(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm">
          {["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "ADAUSDT"].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <label className="text-xs font-medium text-slate-500 mb-1.5 block">Direction</label>
        <div className="flex bg-slate-100 rounded-xl p-1 mb-4">
          <button type="button" onClick={() => setDirection("buy")} className={`flex-1 py-2 rounded-lg text-sm font-medium ${direction === "buy" ? "bg-green-600 text-white" : "text-slate-500"}`}>Buy</button>
          <button type="button" onClick={() => setDirection("sell")} className={`flex-1 py-2 rounded-lg text-sm font-medium ${direction === "sell" ? "bg-red-500 text-white" : "text-slate-500"}`}>Sell</button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Trade Duration (min)</label>
            <input type="number" min="1" value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-3 text-sm" required />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Visible For (min)</label>
            <input type="number" min="1" value={visibilityMinutes} onChange={(e) => setVisibilityMinutes(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-3 text-sm" required />
          </div>
        </div>
      </div>

      {targeted && (
        <div className="mb-4">
          <label className="text-xs font-medium text-slate-500 mb-1.5 block">Select Users ({selectedIds.length} selected)</label>
          <UserMultiSelect selectedIds={selectedIds} onChange={setSelectedIds} />
        </div>
      )}

      <button type="submit" disabled={mutation.isPending} className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50">
        {mutation.isPending ? "Creating..." : targeted ? `Send to ${selectedIds.length} User(s)` : "Create Public Signal"}
      </button>
    </form>
  );
}

function HistoryTab() {
  const queryClient = useQueryClient();
  const { data: signals } = useQuery<Signal[]>({
    queryKey: ["adminSignals"],
    queryFn: async () => (await apiClient.get("/trade/signals/all")).data,
    refetchInterval: 10000,
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => apiClient.post(`/trade/signals/${id}/deactivate`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["adminSignals"] }),
  });

  const getStatus = (s: Signal) => {
    if (!s.isActive) return { label: "Deactivated", style: "bg-slate-100 text-slate-400" };
    if (new Date(s.visibleUntil) < new Date()) return { label: "Expired", style: "bg-orange-50 text-orange-600" };
    return { label: "Live", style: "bg-green-50 text-green-600" };
  };

  return (
    <div>
      {signals?.length === 0 && <p className="text-slate-400 text-sm">No signals yet</p>}
      {signals?.map((s) => {
        const status = getStatus(s);
        const isTargeted = s.targetUserIds?.length > 0;
        return (
          <div key={s._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
            <div className="flex justify-between items-start mb-2">
              <div>
                <p className="font-medium text-slate-800 text-sm">{s.title}</p>
                <p className="text-xs text-slate-400">{s.coin} · <span className={s.direction === "buy" ? "text-green-600 font-medium" : "text-red-500 font-medium"}>{s.direction.toUpperCase()}</span></p>
              </div>
              <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${status.style}`}>{status.label}</span>
            </div>
            {isTargeted && (
              <div className="bg-purple-50 text-purple-600 text-xs font-medium px-2.5 py-1.5 rounded-lg mb-2">
                Targeted ({s.targetUserIds.length}): {s.targetUserIds.map((u) => u.fullName).join(", ")}
              </div>
            )}
            <div className="flex justify-between text-xs text-slate-400 mb-3">
              <span>Trade {s.durationMinutes}min · Visible {s.visibilityMinutes}min</span>
              <span>{s.followerCount} followers</span>
            </div>
            {status.label === "Live" && (
              <button onClick={() => deactivate.mutate(s._id)} disabled={deactivate.isPending} className="w-full flex items-center justify-center gap-1.5 bg-red-50 text-red-600 text-xs font-medium py-2 rounded-lg disabled:opacity-50">
                <CloseIcon /> Deactivate Now
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function AdminSignalsPage() {
  const user = useAuthStore((s) => s.user);
  const isMainAdmin = user?.role === "main_admin";
  const [tab, setTab] = useState("public");

  const tabs = [
    { key: "public", label: "Public" },
    { key: "targeted", label: "Targeted" },
    ...(isMainAdmin ? [{ key: "history", label: "History" }] : []),
  ];

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Signals</h1>
      <TabBar tabs={tabs} active={tab} onChange={setTab} />
      {tab === "public" && <SignalForm key="public" targeted={false} />}
      {tab === "targeted" && <SignalForm key="targeted" targeted />}
      {tab === "history" && isMainAdmin && <HistoryTab />}
    </div>
  );
}