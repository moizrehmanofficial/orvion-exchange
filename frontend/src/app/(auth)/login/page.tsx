"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import AuthShell from "@/components/AuthShell";
import { useAuthStore } from "@/store/authStore";
import { Field, Input, PasswordInput, CodeInput, Button, Notice } from "@/components/ui";
import { apiErrorMessage } from "@/lib/apiError";

export default function LoginPage() {
  const router = useRouter();
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const setUser = useAuthStore((s) => s.setUser);

  const [step, setStep] = useState<"credentials" | "2fa">("credentials");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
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
    <AuthShell
      title={step === "credentials" ? "Welcome back" : "Two-factor authentication"}
      subtitle={step === "credentials" ? "Log in to continue" : "Enter the code from your authenticator app"}
    >
      <form onSubmit={step === "credentials" ? handleLogin : handleVerify2FA}>
        {error && (
          <Notice tone="danger" className="mb-4">
            {error}
          </Notice>
        )}

        {step === "credentials" ? (
          <>
            <Field label="Email or username">
              <Input
                type="text"
                placeholder="you@example.com or username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
              />
            </Field>

            <Field
              label="Password"
              right={
                <a href="/forgot-password" className="text-[12px] font-medium text-primary">
                  Forgot password?
                </a>
              }
              className="mb-6"
            >
              <PasswordInput
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </Field>

            <Button type="submit" loading={loading}>
              {loading ? "Logging in..." : "Log in"}
            </Button>

            <p className="text-center text-[14px] text-ink-2 mt-6">
              Don&apos;t have an account?{" "}
              <a href="/register" className="text-primary font-semibold">
                Sign up
              </a>
            </p>
          </>
        ) : (
          <>
            <Field label="6-digit code" className="mb-6">
              <CodeInput value={code} onChange={setCode} autoFocus />
            </Field>

            <Button type="submit" loading={loading} disabled={code.length !== 6}>
              {loading ? "Verifying..." : "Verify and log in"}
            </Button>

            <Button
              variant="ghost"
              className="mt-2"
              onClick={() => {
                setStep("credentials");
                setCode("");
                setError("");
              }}
            >
              Back to login
            </Button>
          </>
        )}
      </form>
    </AuthShell>
  );
}
