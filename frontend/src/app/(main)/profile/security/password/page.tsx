"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { BackIcon, LockIcon, EyeIcon, EyeOffIcon } from "@/components/icons";
import { apiErrorMessage } from "@/lib/apiError";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const change = useMutation({
    mutationFn: () => apiClient.post("/auth/change-password", { currentPassword, newPassword }),
    onSuccess: () => {
      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
    },
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess(false);
    change.mutate();
  };

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="text-slate-600">
          <BackIcon />
        </button>
        <div className="flex items-center gap-2">
          <LockIcon />
          <h1 className="text-lg font-semibold">Password</h1>
        </div>
      </div>

      {success && (
        <div className="bg-green-50 text-green-600 text-sm rounded-lg px-3 py-2.5 mb-4">
          Password changed successfully
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
        {error && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2 mb-3">{error}</div>}

        <label className="text-xs font-medium text-slate-500 mb-1.5 block">Current Password</label>
        <div className="relative mb-3">
          <input
            type={showCurrent ? "text" : "password"}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-3 py-2.5 pr-10 text-sm"
            required
          />
          <button type="button" onClick={() => setShowCurrent(!showCurrent)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
            {showCurrent ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>

        <label className="text-xs font-medium text-slate-500 mb-1.5 block">New Password</label>
        <div className="relative mb-4">
          <input
            type={showNew ? "text" : "password"}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="w-full border border-slate-200 rounded-xl px-3 py-2.5 pr-10 text-sm"
            required
          />
          <button type="button" onClick={() => setShowNew(!showNew)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
            {showNew ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>

        <button
          type="submit"
          disabled={change.isPending}
          className="w-full bg-blue-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
        >
          {change.isPending ? "Changing..." : "Change Password"}
        </button>
      </form>
    </div>
  );
}