"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import Logo from "@/components/Logo";
import { useAuthStore } from "@/store/authStore";
import { EyeIcon, EyeOffIcon } from "@/components/icons";
import { apiErrorMessage } from "@/lib/apiError";

export default function LoginPage() {
  const router = useRouter();
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const setUser = useAuthStore((s) => s.setUser);

  const [step, setStep] = useState<"credentials" | "2fa">("credentials");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");
  const [pendingToken, setPendingToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const goToApp = (user: { role?: string }) => {
    const isAdmin = user.role === "main_admin" || user.role === "sub_admin";
    router.replace(isAdmin ? "/admin/dashboard" : "/home");
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiClient.post("/auth/login", { identifier, password });

      if (res.data.requiresTwoFA) {
        setPendingToken(res.data.pendingToken);
        setStep("2fa");
        return;
      }

      setAccessToken(res.data.accessToken);
      setUser(res.data.user);
      goToApp(res.data.user);
    } catch (err) {
      setError(apiErrorMessage(err, "Login failed. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiClient.post(
        "/auth/login/2fa-verify",
        { code },
        { headers: { Authorization: `Bearer ${pendingToken}` } }
      );
      setAccessToken(res.data.accessToken);
      setUser(res.data.user);
      goToApp(res.data.user);
    } catch (err) {
      setError(apiErrorMessage(err, "Invalid code"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-blue-600 to-blue-500">
      <div className="pt-16 pb-10 px-6 text-center text-white">
        <Logo size={64} className="mx-auto mb-3" />
        <p className="text-blue-100 text-xs font-medium tracking-wide mb-1">ORVION EXCHANGE</p>
        <h1 className="text-2xl font-semibold">{step === "credentials" ? "Welcome back" : "Two-Factor Authentication"}</h1>
        <p className="text-blue-100 text-sm mt-1">
          {step === "credentials" ? "Log in to continue trading" : "Enter the code from your authenticator app"}
        </p>
      </div>

      <form
        onSubmit={step === "credentials" ? handleLogin : handleVerify2FA}
        className="flex-1 bg-white rounded-t-[28px] px-6 pt-8 pb-10"
      >
        {error && (
          <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-4">
            {error}
          </div>
        )}

        {step === "credentials" ? (
          <>
            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Email or Username</label>
            <input
              type="text"
              placeholder="you@example.com or your_username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
            />

            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Password</label>
            <div className="relative mb-6">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-3 pr-11 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>

            <div className="flex justify-end mb-4">
              <a href="/forgot-password" className="text-xs text-blue-600 font-medium">
                Forgot password?
              </a>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
            >
              {loading ? "Logging in..." : "Log In"}
            </button>

            <p className="text-center text-sm text-slate-500 mt-6">
              Don&apos;t have an account?{" "}
              <a href="/register" className="text-blue-600 font-medium">Sign up</a>
            </p>
          </>
        ) : (
          <>
            <label className="text-xs font-medium text-slate-500 mb-1.5 block">6-Digit Code</label>
            <input
              type="text"
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-6 text-center text-2xl tracking-[0.5em] font-semibold focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
              maxLength={6}
              autoFocus
            />

            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify & Log In"}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("credentials");
                setCode("");
                setError("");
              }}
              className="w-full text-slate-400 text-sm font-medium py-3 mt-2"
            >
              Back to login
            </button>
          </>
        )}
      </form>
    </div>
  );
}