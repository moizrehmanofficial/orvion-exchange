"use client";

import { useState, FormEvent, Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import Logo from "@/components/Logo";
import { useAuthStore } from "@/store/authStore";
import { EyeIcon, EyeOffIcon } from "@/components/icons";

function RegisterPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const setUser = useAuthStore((s) => s.setUser);

  const [step, setStep] = useState<"form" | "otp">("form");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Referral link se aaye hue user ke liye code khud-b-khud fill ho jaye
  useEffect(() => {
    const ref = searchParams.get("ref");
    if (ref) setReferralCode(ref.toUpperCase());
  }, [searchParams]);

  const cleanUsername = (val: string) => val.toLowerCase().replace(/[^a-z0-9]/g, "");

  const validateForm = (): string | null => {
    if (!fullName.trim()) return "Full name is required";
    if (username.length < 3 || username.length > 20) return "Username must be 3-20 characters";
    if (!/^[a-z0-9]+$/.test(username)) return "Username can only contain lowercase letters and numbers";
    if (!email.trim()) return "Email is required";
    if (password.length < 8) return "Password must be at least 8 characters";
    if (password !== confirmPassword) return "Passwords do not match";
    if (!agreeTerms) return "You must agree to the Terms & Conditions";
    return null;
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      await apiClient.post("/auth/register/request-otp", { email });
      setStep("otp");
    } catch (err: any) {
      setError(err.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiClient.post("/auth/register/verify", {
        email,
        otp,
        fullName,
        username,
        password,
        referralCode: referralCode || undefined,
      });
      setAccessToken(res.data.accessToken);
      setUser(res.data.user);
      router.replace("/home");
    } catch (err: any) {
      setError(err.response?.data?.message || "Invalid or expired OTP");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-blue-600 to-blue-500">
      <div className="pt-16 pb-10 px-6 text-center text-white">
        <Logo size={64} className="mx-auto mb-3" />
        <p className="text-blue-100 text-xs font-medium tracking-wide mb-1">ORVION EXCHANGE</p>
        <h1 className="text-2xl font-semibold">{step === "form" ? "Create Account" : "Verify Your Email"}</h1>
        <p className="text-blue-100 text-sm mt-1">
          {step === "form" ? "Fill in your details to get started" : `Enter the code sent to ${email}`}
        </p>
      </div>

      <form
        onSubmit={step === "form" ? handleFormSubmit : handleVerify}
        className="flex-1 bg-white rounded-t-[28px] px-6 pt-8 pb-10"
      >
        {error && (
          <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-4">{error}</div>
        )}

        {step === "form" ? (
          <>
            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
              required
            />

            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(cleanUsername(e.target.value))}
              placeholder="lowercase letters and numbers only"
              maxLength={20}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
              required
            />

            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
              required
            />

            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Password</label>
            <div className="relative mb-4">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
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

            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Confirm Password</label>
            <input
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
              required
            />

            <label className="text-xs font-medium text-slate-500 mb-1.5 block">Referral Code (optional)</label>
            <input
              type="text"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
            />

            <label className="flex items-start gap-2 mb-6 cursor-pointer">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="w-4 h-4 mt-0.5"
              />
              <span className="text-xs text-slate-500">
                I agree to the <span className="text-blue-600 font-medium">Terms & Conditions</span> and{" "}
                <span className="text-blue-600 font-medium">Privacy Policy</span>
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
            >
              {loading ? "Sending OTP..." : "Sign Up"}
            </button>

            <p className="text-center text-sm text-slate-500 mt-6">
              Already have an account?{" "}
              <a href="/login" className="text-blue-600 font-medium">Log in</a>
            </p>
          </>
        ) : (
          <>
            <label className="text-xs font-medium text-slate-500 mb-1.5 block">6-Digit Code</label>
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-6 text-center text-2xl tracking-[0.5em] font-semibold focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
              maxLength={6}
              autoFocus
              required
            />

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full bg-blue-600 hover:bg-blue-700 transition text-white font-medium py-3.5 rounded-xl disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify & Create Account"}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("form");
                setOtp("");
                setError("");
              }}
              className="w-full text-slate-400 text-sm font-medium py-3 mt-2"
            >
              Back to edit details
            </button>
          </>
        )}
      </form>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-blue-600" />}>
      <RegisterPageContent />
    </Suspense>
  );
}