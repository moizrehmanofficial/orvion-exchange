"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import AuthShell from "@/components/AuthShell";
import { Field, Input, PasswordInput, CodeInput, Button, Notice, Icon } from "@/components/ui";
import { apiErrorMessage } from "@/lib/apiError";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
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
      <AuthShell title="Password reset">
        <div className="flex flex-col items-center text-center pt-2">
          <div className="w-16 h-16 rounded-full bg-success-tint text-success flex items-center justify-center mb-4">
            <Icon name="check" size={30} strokeWidth={2.6} />
          </div>
          <p className="text-[15px] font-semibold text-ink mb-1">Your password has been changed</p>
          <p className="text-[13px] text-ink-2 mb-6">
            You can now log in with your new password. Withdrawals are paused for 24 hours for your security.
          </p>
          <Button onClick={() => router.push("/login")}>Go to login</Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Reset password"
      subtitle={step === "email" ? "Enter your email to get a reset code" : "Enter the code and your new password"}
    >
      <form onSubmit={step === "email" ? handleRequestOtp : handleReset}>
        {error && (
          <Notice tone="danger" className="mb-4">
            {error}
          </Notice>
        )}

        {step === "email" ? (
          <>
            <Field label="Email" className="mb-6">
              <Input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </Field>
            <Button type="submit" loading={loading}>
              {loading ? "Sending..." : "Send reset code"}
            </Button>
          </>
        ) : (
          <>
            <Notice tone="info" className="mb-4">
              If <b>{email}</b> is registered, we sent a 6-digit code to it.
            </Notice>
            <Field label="Email code">
              <CodeInput value={otp} onChange={setOtp} autoFocus />
            </Field>
            <Field label="New password" hint="At least 8 characters" className="mb-6">
              <PasswordInput
                placeholder="Enter a new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </Field>
            <Button type="submit" loading={loading}>
              {loading ? "Resetting..." : "Reset password"}
            </Button>
          </>
        )}

        <p className="text-center text-[14px] text-ink-2 mt-6">
          Remembered your password?{" "}
          <a href="/login" className="text-primary font-semibold">
            Log in
          </a>
        </p>
      </form>
    </AuthShell>
  );
}
