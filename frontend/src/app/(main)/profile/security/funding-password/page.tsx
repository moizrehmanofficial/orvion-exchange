"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { BackIcon, KeyIcon, EyeIcon, EyeOffIcon } from "@/components/icons";
import { apiErrorMessage } from "@/lib/apiError";

export default function FundingPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"request" | "set">("request");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const requestOtp = useMutation({
    mutationFn: () => apiClient.post("/security/funding-password/request-otp"),
    onSuccess: () => setStep("set"),
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const setPassword = useMutation({
    mutationFn: () => apiClient.post("/security/funding-password/set", { newPassword, otp }),
    onSuccess: () => setSuccess(true),
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (step === "request") requestOtp.mutate();
    else setPassword.mutate();
  };

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="text-slate-600">
          <BackIcon />
        </button>
        <div className="flex items-center gap-2">
          <KeyIcon />
          <h1 className="text-lg font-semibold">Funding Password</h1>
        </div>
      </div>

      {success && (
        <div className="bg-green-50 text-green-600 text-sm rounded-lg px-3 py-2.5 mb-4">
          Funding password updated successfully
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
        {error && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2 mb-3">{error}</div>}

        {step === "request" ? (
          <>
            <p className="text-sm text-slate-500 mb-4">
              An OTP will be sent to your email to set your funding password. This is required before you can withdraw.
            </p>
            <button
              type="submit"
              disabled={requestOtp.isPending}
              className="w-full bg-blue-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
            >
              {requestOtp.isPending ? "Sending..." : "Send OTP"}
            </button>
          </>
        ) : (
          <>
            <label className="text-xs font-medium text-slate-500 mb-1.5 block">OTP Code</label>
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="6-digit code"
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-3 text-sm"
              required
            />
            <label className="text-xs font-medium text-slate-500 mb-1.5 block">New Funding Password</label>
            <div className="relative mb-4">
              <input
                type={showPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                minLength={6}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 pr-10 text-sm"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>
            <button
              type="submit"
              disabled={setPassword.isPending}
              className="w-full bg-blue-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
            >
              {setPassword.isPending ? "Saving..." : "Set Funding Password"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}