"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import Avatar from "@/components/Avatar";
import TabBar from "@/components/TabBar";
import { CloseIcon, CheckIcon, LockIcon } from "@/components/icons";
import { apiErrorMessage } from "@/lib/apiError";

interface CatalogItem {
  key: string;
  tier: "free" | "premium" | "ultra";
  price: number;
  owned: boolean;
}

interface Catalog {
  current: string | null;
  avatars: CatalogItem[];
}

interface AvatarPickerProps {
  currentKey?: string | null;
  fallbackLetter?: string;
  onClose: () => void;
}

const TIER_TABS = [
  { key: "free", label: "Free" },
  { key: "premium", label: "Premium" },
  { key: "ultra", label: "Ultra" },
];

export default function AvatarPicker({ currentKey, fallbackLetter, onClose }: AvatarPickerProps) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("free");
  const [selected, setSelected] = useState<string | null>(currentKey ?? "d1");
  const [error, setError] = useState("");

  const { data: catalog } = useQuery<Catalog>({
    queryKey: ["avatarCatalog"],
    queryFn: async () => (await apiClient.get("/profile/avatars")).data,
  });

  const { data: wallet } = useQuery<{ fundingBalance: number }>({
    queryKey: ["wallet"],
    queryFn: async () => (await apiClient.get("/wallet")).data,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["me"] });
    queryClient.invalidateQueries({ queryKey: ["avatarCatalog"] });
    queryClient.invalidateQueries({ queryKey: ["wallet"] });
  };

  const useAvatar = useMutation({
    mutationFn: () => apiClient.patch("/profile/avatar", { avatarKey: selected }),
    onSuccess: () => {
      refresh();
      onClose();
    },
    onError: (err) => setError(apiErrorMessage(err, "Could not save the avatar")),
  });

  const buyAvatar = useMutation({
    mutationFn: () => apiClient.post("/profile/avatars/purchase", { avatarKey: selected }),
    onSuccess: () => {
      refresh();
      onClose();
    },
    onError: (err) => setError(apiErrorMessage(err, "Could not buy the avatar")),
  });

  const items = (catalog?.avatars || []).filter((a) => a.tier === tab);
  const item = catalog?.avatars.find((a) => a.key === selected);
  const funding = wallet?.fundingBalance ?? 0;
  const busy = useAvatar.isPending || buyAvatar.isPending;

  const renderAction = () => {
    if (!item) {
      return (
        <button disabled className="w-full bg-blue-600 text-white font-medium py-3 rounded-xl opacity-50">
          Select an avatar
        </button>
      );
    }
    if (item.owned) {
      const inUse = item.key === catalog?.current;
      return (
        <button
          onClick={() => {
            setError("");
            useAvatar.mutate();
          }}
          disabled={busy || inUse}
          className="w-full bg-blue-600 text-white font-medium py-3 rounded-xl disabled:opacity-50"
        >
          {inUse ? "Currently in use" : useAvatar.isPending ? "Saving..." : "Use this avatar"}
        </button>
      );
    }
    const canAfford = funding >= item.price;
    return (
      <>
        <button
          onClick={() => {
            setError("");
            buyAvatar.mutate();
          }}
          disabled={busy || !canAfford}
          className="w-full bg-amber-500 text-white font-medium py-3 rounded-xl disabled:opacity-50"
        >
          {buyAvatar.isPending ? "Buying..." : `Buy for $${item.price.toFixed(2)}`}
        </button>
        <p className={`text-xs text-center mt-2 ${canAfford ? "text-slate-400" : "text-red-500"}`}>
          {canAfford
            ? `Paid from your Funding Wallet ($${funding.toFixed(2)} available)`
            : `Not enough balance. Funding Wallet: $${funding.toFixed(2)}`}
        </p>
      </>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex justify-center items-end" onClick={onClose}>
      <div className="w-full max-w-[480px] bg-white rounded-t-sheet p-5 pb-8 animate-sheet-up" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-900">Choose your avatar</h2>
          <button onClick={onClose} className="text-slate-400" aria-label="Close">
            <CloseIcon />
          </button>
        </div>

        <div className="flex justify-center mb-4">
          <Avatar avatarKey={selected} size={96} fallbackLetter={fallbackLetter} />
        </div>

        <TabBar tabs={TIER_TABS} active={tab} onChange={setTab} />

        {error && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2 mb-3">{error}</div>}

        <div className="grid grid-cols-4 gap-3 mb-5 max-h-[34vh] overflow-y-auto p-1">
          {!catalog && <p className="col-span-4 text-center text-slate-400 text-sm py-6">Loading...</p>}
          {items.map((a) => {
            const active = selected === a.key;
            return (
              <button
                key={a.key}
                type="button"
                onClick={() => setSelected(a.key)}
                className={`relative rounded-full p-0.5 ${active ? "ring-2 ring-blue-600" : "ring-1 ring-slate-200"}`}
                aria-label={`Avatar ${a.key}`}
              >
                <Avatar avatarKey={a.key} size={64} />
                {!a.owned && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-0.5 bg-slate-900 text-white text-[10px] font-medium px-1.5 py-0.5 rounded-full">
                    <LockIcon /> ${a.price.toFixed(2)}
                  </span>
                )}
                {active && a.owned && (
                  <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-blue-600 text-white rounded-full flex items-center justify-center">
                    <CheckIcon />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {renderAction()}
      </div>
    </div>
  );
}