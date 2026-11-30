"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { apiClient } from "@/lib/apiClient";
import { apiErrorMessage } from "@/lib/apiError";
import { Page, Field, CodeInput, PasswordInput, Button, Icon, StatusPill, Skeleton, toast } from "@/components/ui";

interface Me {
  isTwoFAEnabled: boolean;
}

export default function TwoFAPage() {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<"start" | "scan">("start");
  const [otpauthUrl, setOtpauthUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");

  const { data: me, isLoading } = useQuery<Me>({
    queryKey: ["me"],
    queryFn: async () => (await apiClient.get("/auth/me")).data,
  });

  const setup = useMutation({
    mutationFn: () => apiClient.post("/security/2fa/setup", { password }),
    onSuccess: (res) => {
      setPassword("");
      setOtpauthUrl(res.data.otpauthUrl);
      setSecret(res.data.secret);
      setStep("scan");
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Something went wrong")),
  });

  const enable = useMutation({
    mutationFn: () => apiClient.post("/security/2fa/enable", { code }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      setCode("");
      toast.success("Google Authenticator bound");
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Something went wrong")),
  });

  const disable = useMutation({
    mutationFn: () => apiClient.post("/security/2fa/disable", { code }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      setCode("");
      setStep("start");
      toast.success("Google Authenticator unbound");
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Something went wrong")),
  });

  const copySecret = async () => {
    try {
      await navigator.clipboard.writeText(secret);
      toast.success("Secret key copied");
    } catch {
      toast.error("Could not copy the key");
    }
  };

  return (
    <Page title="Google Authenticator" backHref="/profile/security">
      {isLoading ? (
        <Skeleton className="h-40 rounded-card" />
      ) : me?.isTwoFAEnabled ? (
        <>
          <div className="flex flex-col items-center text-center pt-2 pb-6">
            <div className="w-16 h-16 rounded-full bg-success-tint text-success flex items-center justify-center mb-3">
              <Icon name="shield" size={30} />
            </div>
            <StatusPill tone="success">Bound</StatusPill>
            <p className="text-[13px] text-ink-2 mt-3 max-w-[300px]">
              Your account asks for an authenticator code at login and for every withdrawal.
            </p>
          </div>
          <Field label="Enter your current code to unbind" className="mb-5">
            <CodeInput value={code} onChange={setCode} />
          </Field>
          <Button variant="danger-soft" onClick={() => disable.mutate()} loading={disable.isPending} disabled={code.length !== 6}>
            Unbind authenticator
          </Button>
        </>
      ) : step === "start" ? (
        <>
          <div className="flex flex-col items-center text-center pt-2 pb-6">
            <div className="w-16 h-16 rounded-full bg-primary-tint text-primary flex items-center justify-center mb-3">
              <Icon name="authenticator" size={30} />
            </div>
            <StatusPill tone="neutral">Not bound</StatusPill>
            <p className="text-[13px] text-ink-2 mt-3 max-w-[300px]">
              Use an authenticator app such as Google Authenticator or Authy to add a second step at login and on withdrawals.
            </p>
          </div>
          <Field label="Login password" hint="Confirm it is you before binding an authenticator" className="mb-5">
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </Field>
          <Button onClick={() => setup.mutate()} loading={setup.isPending} disabled={!password}>
            Start setup
          </Button>
        </>
      ) : (
        <>
          <p className="text-[13px] text-ink-2 mb-3">1. Scan this QR code with your authenticator app.</p>
          <div className="flex justify-center mb-4">
            <div className="p-3 bg-white rounded-card border border-line">
              <QRCodeSVG value={otpauthUrl} size={180} />
            </div>
          </div>
          <p className="text-[13px] text-ink-2 mb-1.5">Or enter this secret key manually:</p>
          <div className="flex items-center gap-2 bg-card rounded-field px-3 py-2.5 mb-5">
            <p className="flex-1 font-mono text-[13px] text-ink break-all">{secret}</p>
            <button
              type="button"
              onClick={copySecret}
              aria-label="Copy secret key"
              className="w-9 h-9 shrink-0 rounded-field bg-white text-primary flex items-center justify-center"
            >
              <Icon name="copy" size={18} />
            </button>
          </div>
          <Field label="2. Enter the 6-digit code from the app" className="mb-5">
            <CodeInput value={code} onChange={setCode} />
          </Field>
          <Button onClick={() => enable.mutate()} loading={enable.isPending} disabled={code.length !== 6}>
            Bind
          </Button>
        </>
      )}
    </Page>
  );
}
