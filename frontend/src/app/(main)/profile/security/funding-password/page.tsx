"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { apiErrorMessage } from "@/lib/apiError";
import { Page, Field, PasswordInput, CodeInput, Button, Icon, Notice, toast } from "@/components/ui";

// Same limits as the backend
const MIN_LENGTH = 6;
const MAX_LENGTH = 64;

export default function FundingPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"request" | "set">("request");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<{ otp?: string; next?: string; confirm?: string }>({});

  const requestOtp = useMutation({
    mutationFn: () => apiClient.post("/security/funding-password/request-otp"),
    onSuccess: () => {
      setStep("set");
      toast.success("Code sent to your email");
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Something went wrong")),
  });

  const setPassword = useMutation({
    mutationFn: () => apiClient.post("/security/funding-password/set", { newPassword, otp }),
    onSuccess: (res) => {
      toast.success(res.data?.message || "Funding password updated");
      router.push("/profile/security");
    },
    onError: (err) => {
      const message = apiErrorMessage(err, "Something went wrong");
      if (/otp/i.test(message)) setErrors({ otp: message });
      toast.error(message);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (step === "request") return requestOtp.mutate();
    const found: typeof errors = {};
    if (otp.length !== 6) found.otp = "Enter the 6-digit code";
    if (newPassword.length < MIN_LENGTH || newPassword.length > MAX_LENGTH)
      found.next = `${MIN_LENGTH} to ${MAX_LENGTH} characters`;
    if (confirmPassword !== newPassword) found.confirm = "Passwords do not match";
    setErrors(found);
    if (Object.keys(found).length === 0) setPassword.mutate();
  };

  return (
    <Page title="Funding password" backHref="/profile/security">
      <form onSubmit={handleSubmit} noValidate>
        {step === "request" ? (
          <>
            <div className="flex flex-col items-center text-center pt-4 pb-6">
              <div className="w-16 h-16 rounded-full bg-primary-tint text-primary flex items-center justify-center mb-4">
                <Icon name="key" size={30} />
              </div>
              <p className="text-[15px] font-semibold text-ink mb-1">Set or change your funding password</p>
              <p className="text-[13px] text-ink-2 max-w-[300px]">
                It is required for every withdrawal. We will email you a code to confirm it&apos;s you.
              </p>
            </div>
            <Button type="submit" loading={requestOtp.isPending}>
              <Icon name="mail" size={18} /> Send code to email
            </Button>
          </>
        ) : (
          <>
            <Notice tone="info" className="mb-5">
              Enter the code we sent to your email, then choose your new funding password.
            </Notice>
            <Field label="Email code" error={errors.otp}>
              <CodeInput value={otp} onChange={setOtp} error={!!errors.otp} autoFocus />
            </Field>
            <Field label="New funding password" error={errors.next} hint={`${MIN_LENGTH} to ${MAX_LENGTH} characters`}>
              <PasswordInput
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                error={!!errors.next}
              />
            </Field>
            <Field label="Confirm new funding password" error={errors.confirm} className="mb-6">
              <PasswordInput
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                error={!!errors.confirm}
              />
            </Field>
            <Button type="submit" loading={setPassword.isPending}>
              Confirm
            </Button>
            <Button variant="ghost" className="mt-2" onClick={() => requestOtp.mutate()} disabled={requestOtp.isPending}>
              Resend code
            </Button>
          </>
        )}
      </form>
    </Page>
  );
}
