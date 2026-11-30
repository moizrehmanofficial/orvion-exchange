"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import Logo from "@/components/Logo";
import { EyeIcon, EyeOffIcon } from "@/components/icons";
import { apiErrorMessage } from "@/lib/apiError";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiClient.post("/auth/forgot-password/request-otp", { email });
      setStep("reset");
    } catch (err) {
      setError(apiErrorMessage(err, "Something went wrong"));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiClient.post("/auth/forgot-password/reset", { email, otp, newPassword });
      setSuccess(true);
    } catch (err) {
      setError(apiErrorMessage(err, "Something went wrong"));
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-b from-blue-600 to-blue-500">
        <div className="flex-1 flex items-center justify-center px-6">
          <div className="bg-white rounded-2xl p-6 text-center max-w-sm w-full">
            <h2 className="text-lg font-semibold text-slate-900 mb-2">Password Reset</h2>
            <p className="text-sm text-slate-500 mb-6">
              Your password has been changed successfully. You can now log in with your new password.
            </p>
            <button
              onClick={() => router.push("/login")}
              className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3 rounded-xl"
            >
              Go to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-blue-600 to-blue-500">
      <div className="pt-16 pb-10 px-6 text-center text-white">
        <Logo size={64} className="mx-auto mb-3" />
        <p className="text-blue-100 text-xs font-medium tracking-wide mb-1">ORVION EXCHANGE</p>
        <h1 className="text-2xl font-semibold">Reset Password</h1>
        <p className="text-blue-100 text-sm mt-1">
          {step === "email" ? "Enter your email to get a reset code" : "Enter the code and your new password"}
        </p>
      </div>

      <form
        onSubmit={step === "email" ? handleRequestOtp : handleReset}
        className="flex-1 bg-white rounded-t-[28px] px-6 pt-8 pb-10"
      >
        {error && (
          <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-4">{error}</div>
        )}

        {step === "email" ? (
          <>
            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Email</label>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-6 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
            >
              {loading ? "Sending..." : "Send Reset Code"}
            </button>
          </>
        ) : (
          <>
            <label className="text-xs font-medium text-slate-500 mb-1.5 block">OTP Code</label>
            <input
              type="text"
              placeholder="6-digit code"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
              required
            />

            <label className="text-xs font-medium text-slate-500 mb-1.5 block">New Password</label>
            <div className="relative mb-6">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="At least 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-3 pr-11 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
            >
              {loading ? "Resetting..." : "Reset Password"}
            </button>
          </>
        )}

        <p className="text-center text-sm text-slate-500 mt-6">
          Remembered your password?{" "}
          <a href="/login" className="text-blue-600 font-medium">Log in</a>
        </p>
      </form>
    </div>
  );
}