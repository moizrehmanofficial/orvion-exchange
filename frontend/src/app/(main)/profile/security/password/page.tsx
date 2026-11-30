"use client";

import { useState, FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { apiErrorMessage } from "@/lib/apiError";
import { Page, Field, PasswordInput, Button, toast } from "@/components/ui";

export default function ChangePasswordPage() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});

  const change = useMutation({
    mutationFn: () => apiClient.post("/auth/change-password", { currentPassword, newPassword }),
    onSuccess: () => {
      toast.success("Password changed successfully");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    },
    onError: (err) => {
      const message = apiErrorMessage(err, "Something went wrong");
      if (/current password/i.test(message)) setErrors({ current: message });
      toast.error(message);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!currentPassword) found.current = "Required";
    if (newPassword.length < 8) found.next = "At least 8 characters";
    if (confirmPassword !== newPassword) found.confirm = "Passwords do not match";
    setErrors(found);
    if (Object.keys(found).length === 0) change.mutate();
  };

  return (
    <Page title="Change login password" backHref="/profile/security">
      <form onSubmit={handleSubmit} noValidate>
        <Field label="Current password" error={errors.current}>
          <PasswordInput
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            error={!!errors.current}
          />
        </Field>
        <Field label="New password" error={errors.next} hint="8 to 100 characters">
          <PasswordInput
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            error={!!errors.next}
          />
        </Field>
        <Field label="Confirm new password" error={errors.confirm} className="mb-6">
          <PasswordInput
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            error={!!errors.confirm}
          />
        </Field>
        <Button type="submit" loading={change.isPending}>
          Confirm
        </Button>
      </form>
    </Page>
  );
}
