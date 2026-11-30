"use client";

import { useState, FormEvent, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import AuthShell from "@/components/AuthShell";
import { useAuthStore } from "@/store/authStore";
import { Field, Input, PasswordInput, CodeInput, Button, Notice, Icon } from "@/components/ui";
import { apiErrorMessage } from "@/lib/apiError";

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
  // Fill in the code automatically for a user who arrived through a referral link
  const [referralCode, setReferralCode] = useState(() => (searchParams.get("ref") || "").toUpperCase());
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);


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
    } catch (err) {
      setError(apiErrorMessage(err, "Something went wrong"));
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
    } catch (err) {
      setError(apiErrorMessage(err, "Invalid or expired OTP"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={step === "form" ? "Create account" : "Verify your email"}
      subtitle={step === "form" ? "Fill in your details to get started" : `Enter the code sent to ${email}`}
    >
      <form onSubmit={step === "form" ? handleFormSubmit : handleVerify} noValidate>
        {error && (
          <Notice tone="danger" className="mb-4">
            {error}
          </Notice>
        )}

        {step === "form" ? (
          <>
            <Field label="Full name">
              <Input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
            </Field>

            <Field label="Username" hint="3 to 20 lowercase letters and numbers">
              <Input
                type="text"
                value={username}
                onChange={(e) => setUsername(cleanUsername(e.target.value))}
                placeholder="e.g. ali123"
                maxLength={20}
                autoComplete="username"
              />
            </Field>

            <Field label="Email">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </Field>

            <Field label="Password" hint="At least 8 characters">
              <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            </Field>

            <Field label="Confirm password">
              <PasswordInput
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
            </Field>

            <Field label="Referral code (optional)">
              <Input type="text" value={referralCode} onChange={(e) => setReferralCode(e.target.value.toUpperCase())} />
            </Field>

            <label className="flex items-start gap-2.5 mb-6 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="peer sr-only"
              />
              <span
                className="mt-0.5 w-[18px] h-[18px] shrink-0 rounded-[5px] border-2 border-ink-3 flex items-center justify-center text-white peer-checked:bg-primary peer-checked:border-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary/30"
                aria-hidden
              >
                {agreeTerms && <Icon name="check" size={13} strokeWidth={3} />}
              </span>
              <span className="text-[13px] text-ink-2 leading-5">
                I agree to the <span className="text-primary font-medium">Terms and conditions</span> and{" "}
                <span className="text-primary font-medium">Privacy policy</span>
              </span>
            </label>

            <Button type="submit" loading={loading}>
              {loading ? "Sending code..." : "Sign up"}
            </Button>

            <p className="text-center text-[14px] text-ink-2 mt-6">
              Already have an account?{" "}
              <a href="/login" className="text-primary font-semibold">
                Log in
              </a>
            </p>
          </>
        ) : (
          <>
            <Field label="6-digit code" className="mb-6">
              <CodeInput value={otp} onChange={setOtp} autoFocus required />
            </Field>

            <Button type="submit" loading={loading} disabled={otp.length !== 6}>
              {loading ? "Verifying..." : "Verify and create account"}
            </Button>

            <Button
              variant="ghost"
              className="mt-2"
              onClick={() => {
                setStep("form");
                setOtp("");
                setError("");
              }}
            >
              Back to edit details
            </Button>
          </>
        )}
      </form>
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-full bg-primary" />}>
      <RegisterPageContent />
    </Suspense>
  );
}