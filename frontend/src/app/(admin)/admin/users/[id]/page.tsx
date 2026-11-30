"use client";

import { useState, FormEvent } from "react";
import { useRouter, useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { useAuthStore } from "@/store/authStore";
import { BackIcon, TrashIcon } from "@/components/icons";
import { apiErrorMessage } from "@/lib/apiError";

interface UserDetail {
  _id: string;
  uid: string;
  fullName: string;
  username: string;
  email: string;
  phone?: string;
  fundingBalance: number;
  tradingBalance: number;
  basicVerificationStatus: string;
  advanceVerificationStatus: string;
  role: string;
  isBanned: boolean;
  level?: number;
  qualifyingReferralCount?: number;
}

const VSTATUS_LABEL: Record<string, string> = {
  none: "Not submitted",
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
};
const VSTATUS_COLOR: Record<string, string> = {
  none: "bg-slate-100 text-slate-400",
  pending: "bg-orange-50 text-orange-600",
  approved: "bg-green-50 text-green-600",
  rejected: "bg-red-50 text-red-600",
};

export default function AdminUserDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const isMainAdmin = currentUser?.role === "main_admin";

  const { data: user, isLoading } = useQuery<UserDetail>({
    queryKey: ["adminUserDetail", id],
    queryFn: async () => (await apiClient.get(`/admin/users/${id}`)).data,
  });

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [basicStatus, setBasicStatus] = useState("none");
  const [advanceStatus, setAdvanceStatus] = useState("none");
  const [role, setRole] = useState("user");
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState(false);

  const [wallet, setWallet] = useState<"funding" | "trading">("funding");
  const [amount, setAmount] = useState("");
  const [operation, setOperation] = useState<"add" | "subtract">("add");
  const [note, setNote] = useState("");
  const [balanceError, setBalanceError] = useState("");
  const [balanceSuccess, setBalanceSuccess] = useState(false);

  const [setFundingValue, setSetFundingValue] = useState("");
  const [setTradingValue, setSetTradingValue] = useState("");
  const [exactError, setExactError] = useState("");
  const [exactSuccess, setExactSuccess] = useState("");

  // Fill the form whenever fresh user data arrives (adjusting state during render, not in an effect)
  const [loadedUser, setLoadedUser] = useState<typeof user>(undefined);
  if (user && user !== loadedUser) {
    setLoadedUser(user);
    {
      setFullName(user.fullName || "");
      setUsername(user.username || "");
      setEmail(user.email || "");
      setPhone(user.phone || "");
      setBasicStatus(user.basicVerificationStatus || "none");
      setAdvanceStatus(user.advanceVerificationStatus || "none");
      setRole(user.role || "user");
      setSetFundingValue(user.fundingBalance?.toFixed(2) ?? "");
      setSetTradingValue(user.tradingBalance?.toFixed(2) ?? "");
    }
  }

  const refreshUser = () => queryClient.invalidateQueries({ queryKey: ["adminUserDetail", id] });

  const updateProfile = useMutation({
    mutationFn: () =>
      apiClient.patch(`/admin/users/${id}`, {
        fullName, username, email, phone,
        basicVerificationStatus: basicStatus,
        advanceVerificationStatus: advanceStatus,
        role,
      }),
    onSuccess: () => {
      setProfileSuccess(true);
      setProfileError("");
      refreshUser();
    },
    onError: (err) => setProfileError(apiErrorMessage(err, "Something went wrong")),
  });

  const adjustBalance = useMutation({
    mutationFn: (payload: { wallet: "funding" | "trading"; amount: number; note?: string }) =>
      apiClient.post(`/admin/users/${id}/adjust-balance`, payload),
    onSuccess: () => refreshUser(),
  });

  const toggleBan = useMutation({
    mutationFn: () => apiClient.post(`/admin/users/${id}/toggle-ban`),
    onSuccess: refreshUser,
  });

  const resetFundingPassword = useMutation({
    mutationFn: () => apiClient.post(`/admin/users/${id}/reset-funding-password`),
  });

  const deleteUser = useMutation({
    mutationFn: () => apiClient.delete(`/admin/users/${id}`),
    onSuccess: () => router.push("/admin/users"),
  });

  const handleProfileSubmit = (e: FormEvent) => {
    e.preventDefault();
    setProfileSuccess(false);
    updateProfile.mutate();
  };

  const handleAdjustSubmit = (e: FormEvent) => {
    e.preventDefault();
    setBalanceSuccess(false);
    setBalanceError("");
    const value = parseFloat(amount);
    if (!(value > 0)) {
      setBalanceError("Enter an amount greater than 0");
      return;
    }
    const signedAmount = operation === "subtract" ? -value : value;
    adjustBalance.mutate(
      { wallet, amount: signedAmount, note: note.trim() || undefined },
      {
        onSuccess: () => {
          setBalanceSuccess(true);
          setAmount("");
          setNote("");
        },
        onError: (err) => setBalanceError(apiErrorMessage(err, "Something went wrong")),
      }
    );
  };

  const handleSetBalance = (target: "funding" | "trading") => {
    setExactError("");
    setExactSuccess("");
    if (!user) return;
    const raw = target === "funding" ? setFundingValue : setTradingValue;
    const newValue = parseFloat(raw);
    if (isNaN(newValue) || newValue < 0) {
      setExactError("Enter a valid, non-negative amount");
      return;
    }
    const current = target === "funding" ? user.fundingBalance : user.tradingBalance;
    const delta = Math.round((newValue - current) * 100) / 100;
    if (delta === 0) {
      setExactSuccess("No change — value is already the same");
      return;
    }
    adjustBalance.mutate(
      { wallet: target, amount: delta, note: "Balance set directly by admin" },
      {
        onSuccess: () => setExactSuccess(`${target === "funding" ? "Funding" : "Trading"} balance updated`),
        onError: (err) => setExactError(apiErrorMessage(err, "Something went wrong")),
      }
    );
  };

  if (isLoading) return <div className="p-4 text-slate-400 text-sm">Loading...</div>;
  if (!user) return <div className="p-4 text-slate-400 text-sm">User not found</div>;

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => router.back()} className="text-slate-600"><BackIcon /></button>
        <div>
          <h1 className="text-lg font-semibold">Edit User</h1>
          <p className="text-xs text-blue-600 font-mono">UID: {user.uid}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3 flex justify-between text-sm">
        <div>
          <p className="text-slate-400">Funding Balance</p>
          <p className="font-semibold text-slate-900">${user.fundingBalance.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-slate-400">Trading Balance</p>
          <p className="font-semibold text-slate-900">${user.tradingBalance.toFixed(2)}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3">
        <p className="text-xs text-slate-400 mb-2">Verification</p>
        <div className="flex gap-2">
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${VSTATUS_COLOR[user.basicVerificationStatus] || VSTATUS_COLOR.none}`}>
            Basic: {VSTATUS_LABEL[user.basicVerificationStatus] || "Not submitted"}
          </span>
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${VSTATUS_COLOR[user.advanceVerificationStatus] || VSTATUS_COLOR.none}`}>
            Advance: {VSTATUS_LABEL[user.advanceVerificationStatus] || "Not submitted"}
          </span>
        </div>
        {(user.level !== undefined) && (
          <p className="text-xs text-slate-400 mt-2">Level {user.level} · {user.qualifyingReferralCount ?? 0} qualifying referrals</p>
        )}
      </div>

      <form onSubmit={handleProfileSubmit} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-4">
        <h2 className="font-semibold text-slate-800 text-sm mb-3">Profile Information</h2>
        {profileError && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2 mb-3">{profileError}</div>}
        {profileSuccess && <div className="bg-green-50 text-green-600 text-sm rounded-lg px-3 py-2 mb-3">Profile updated</div>}

        <label className="text-xs font-medium text-slate-500 mb-1 block">Full Name</label>
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-3 text-sm" />

        <label className="text-xs font-medium text-slate-500 mb-1 block">Username</label>
        <input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ""))} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-3 text-sm" />

        <label className="text-xs font-medium text-slate-500 mb-1 block">Email</label>
        <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-3 text-sm" />

        <label className="text-xs font-medium text-slate-500 mb-1 block">Phone</label>
        <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-3 text-sm" />

        <label className="text-xs font-medium text-slate-500 mb-1 block">Basic Verification</label>
        <select value={basicStatus} onChange={(e) => setBasicStatus(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-3 text-sm">
          <option value="none">Not submitted</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>

        <label className="text-xs font-medium text-slate-500 mb-1 block">Advance Verification</label>
        <select value={advanceStatus} onChange={(e) => setAdvanceStatus(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-3 text-sm">
          <option value="none">Not submitted</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>

        {isMainAdmin && (
          <>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Role (Main Admin only)</label>
            <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-4 text-sm">
              <option value="user">User</option>
              <option value="sub_admin">Sub Admin</option>
              <option value="main_admin">Main Admin</option>
            </select>
          </>
        )}

        <button type="submit" disabled={updateProfile.isPending} className="w-full bg-blue-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50">
          {updateProfile.isPending ? "Saving..." : "Save Profile Changes"}
        </button>
      </form>

      <form onSubmit={handleAdjustSubmit} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-4">
        <h2 className="font-semibold text-slate-800 text-sm mb-3">Adjust Balance</h2>
        {balanceError && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2 mb-3">{balanceError}</div>}
        {balanceSuccess && <div className="bg-green-50 text-green-600 text-sm rounded-lg px-3 py-2 mb-3">Balance adjusted</div>}

        <div className="flex bg-slate-100 rounded-xl p-1 mb-3">
          <button type="button" onClick={() => setWallet("funding")} className={`flex-1 py-2 rounded-lg text-sm font-medium ${wallet === "funding" ? "bg-white shadow-sm" : "text-slate-500"}`}>Funding</button>
          <button type="button" onClick={() => setWallet("trading")} className={`flex-1 py-2 rounded-lg text-sm font-medium ${wallet === "trading" ? "bg-white shadow-sm" : "text-slate-500"}`}>Trading</button>
        </div>

        <label className="text-xs font-medium text-slate-500 mb-1 block">Amount</label>
        <input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-3 text-sm" required />

        <label className="text-xs font-medium text-slate-500 mb-1 block">Operation</label>
        <select value={operation} onChange={(e) => setOperation(e.target.value as "add" | "subtract")} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-3 text-sm">
          <option value="add">Add to balance</option>
          <option value="subtract">Subtract from balance</option>
        </select>

        <label className="text-xs font-medium text-slate-500 mb-1 block">Reason (optional)</label>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Manual correction per support ticket #123" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-4 text-sm" />

        <button type="submit" disabled={adjustBalance.isPending} className="w-full bg-blue-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50">
          {adjustBalance.isPending ? "Applying..." : "Apply Adjustment"}
        </button>
      </form>

      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-4">
        <h2 className="font-semibold text-slate-800 text-sm mb-3">Set Exact Balance</h2>
        <p className="text-xs text-slate-400 mb-3">Directly set the wallet to a specific number instead of adding/subtracting.</p>
        {exactError && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2 mb-3">{exactError}</div>}
        {exactSuccess && <div className="bg-green-50 text-green-600 text-sm rounded-lg px-3 py-2 mb-3">{exactSuccess}</div>}

        <label className="text-xs font-medium text-slate-500 mb-1 block">Funding Balance</label>
        <div className="flex gap-2 mb-3">
          <input type="number" step="0.01" min="0" value={setFundingValue} onChange={(e) => setSetFundingValue(e.target.value)} className="flex-1 border border-slate-200 rounded-xl px-3 py-2.5 text-sm" />
          <button type="button" onClick={() => handleSetBalance("funding")} disabled={adjustBalance.isPending} className="bg-slate-800 text-white text-sm font-medium px-4 rounded-xl disabled:opacity-50">Apply</button>
        </div>

        <label className="text-xs font-medium text-slate-500 mb-1 block">Trading Balance</label>
        <div className="flex gap-2">
          <input type="number" step="0.01" min="0" value={setTradingValue} onChange={(e) => setSetTradingValue(e.target.value)} className="flex-1 border border-slate-200 rounded-xl px-3 py-2.5 text-sm" />
          <button type="button" onClick={() => handleSetBalance("trading")} disabled={adjustBalance.isPending} className="bg-slate-800 text-white text-sm font-medium px-4 rounded-xl disabled:opacity-50">Apply</button>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden mb-4">
        <button onClick={() => toggleBan.mutate()} disabled={toggleBan.isPending} className="w-full text-left p-4 border-b border-slate-50 text-sm font-medium text-slate-700">
          {user.isBanned ? "Unban This User" : "Ban This User"}
        </button>
        <button onClick={() => resetFundingPassword.mutate()} disabled={resetFundingPassword.isPending} className="w-full text-left p-4 text-sm font-medium text-slate-700">
          {resetFundingPassword.isSuccess ? "Funding Password Reset ✓" : "Reset Funding Password"}
        </button>
      </div>

      {isMainAdmin && user.role === "user" && (
        <button
          onClick={() => { if (confirm(`Permanently delete ${user.fullName}? Their funding ($${user.fundingBalance.toFixed(2)}) and trading ($${user.tradingBalance.toFixed(2)}) balances will be forfeited and pending requests cancelled. This cannot be undone.`)) deleteUser.mutate(); }}
          className="w-full flex items-center justify-center gap-2 bg-red-50 text-red-600 text-sm font-medium py-3 rounded-xl"
        >
          <TrashIcon /> Delete User
        </button>
      )}
    </div>
  );
}