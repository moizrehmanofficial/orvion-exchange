"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { apiClient } from "@/lib/apiClient";
import { BackIcon, ShieldIcon } from "@/components/icons";
import { apiErrorMessage } from "@/lib/apiError";

interface Me {
  isTwoFAEnabled: boolean;
}

export default function TwoFAPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<"start" | "scan">("start");
  const [otpauthUrl, setOtpauthUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  const { data: me } = useQuery<Me>({
    queryKey: ["me"],
    queryFn: async () => (await apiClient.get("/auth/me")).data,
  });

  const setup = useMutation({
    mutationFn: () => apiClient.post("/security/2fa/setup"),
    onSuccess: (res) => {
      setOtpauthUrl(res.data.otpauthUrl);
      setSecret(res.data.secret);
      setStep("scan");
    },
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const enable = useMutation({
    mutationFn: () => apiClient.post("/security/2fa/enable", { code }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["me"] }),
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const disable = useMutation({
    mutationFn: () => apiClient.post("/security/2fa/disable", { code }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      setCode("");
    },
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="text-slate-600">
          <BackIcon />
        </button>
        <div className="flex items-center gap-2">
          <ShieldIcon />
          <h1 className="text-lg font-semibold">Two-Factor Authentication</h1>
          {me?.isTwoFAEnabled && (
            <span className="text-xs bg-green-50 text-green-600 px-2 py-0.5 rounded-full">Enabled</span>
          )}
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2 mb-4">{error}</div>}

      {me?.isTwoFAEnabled ? (
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
          <label className="text-xs font-medium text-slate-500 mb-1.5 block">
            Enter your current 2FA code to disable
          </label>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-4 text-center text-lg tracking-widest"
            maxLength={6}
          />
          <button
            onClick={() => disable.mutate()}
            disabled={disable.isPending || code.length !== 6}
            className="w-full bg-red-50 text-red-600 text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
          >
            {disable.isPending ? "Disabling..." : "Disable 2FA"}
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
          {step === "start" ? (
            <>
              <p className="text-sm text-slate-500 mb-4">
                You&apos;ll need an authenticator app (Google Authenticator, Authy, etc.) to scan a QR code.
              </p>
              <button
                onClick={() => setup.mutate()}
                disabled={setup.isPending}
                className="w-full bg-blue-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
              >
                {setup.isPending ? "Starting..." : "Start Setup"}
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-500 mb-3">Scan this QR code with your authenticator app:</p>
              <div className="flex justify-center p-4 bg-slate-50 rounded-xl mb-3">
                <QRCodeSVG value={otpauthUrl} size={180} />
              </div>
              <p className="text-xs text-slate-400 mb-1">Can&apos;t scan? Enter this code manually:</p>
              <p className="text-xs font-mono bg-slate-50 rounded-lg px-3 py-2 mb-4 break-all">{secret}</p>

              <label className="text-xs font-medium text-slate-500 mb-1.5 block">
                Enter the 6-digit code to confirm
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-4 text-center text-lg tracking-widest"
                maxLength={6}
              />
              <button
                onClick={() => enable.mutate()}
                disabled={enable.isPending || code.length !== 6}
                className="w-full bg-blue-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
              >
                {enable.isPending ? "Verifying..." : "Enable 2FA"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}