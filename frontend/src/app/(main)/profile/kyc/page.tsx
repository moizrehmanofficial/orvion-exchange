"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { BackIcon, IdCardIcon, CheckIcon, ClockIcon, CloseIcon } from "@/components/icons";
import ImageDropzone from "@/components/ImageDropzone";
import { apiErrorMessage } from "@/lib/apiError";

interface KycStatus {
  basicVerificationStatus: "none" | "pending" | "approved" | "rejected";
  basicRejectionReason?: string;
  advanceVerificationStatus: "none" | "pending" | "approved" | "rejected";
  advanceRejectionReason?: string;
}

const STATUS_CONFIG = {
  pending: { icon: ClockIcon, bg: "bg-orange-50", text: "text-orange-600", label: "Under Review" },
  approved: { icon: CheckIcon, bg: "bg-green-50", text: "text-green-600", label: "Verified" },
  rejected: { icon: CloseIcon, bg: "bg-red-50", text: "text-red-600", label: "Rejected" },
};

function StatusBadge({ status, reason }: { status: string; reason?: string }) {
  if (status === "none") return null;
  const cfg = STATUS_CONFIG[status as "pending" | "approved" | "rejected"];
  const Icon = cfg.icon;
  return (
    <div className={`${cfg.bg} rounded-xl p-3 flex items-center gap-2 mb-3`}>
      <div className={cfg.text}><Icon /></div>
      <div>
        <p className={`text-sm font-semibold ${cfg.text}`}>{cfg.label}</p>
        {status === "rejected" && reason && <p className="text-xs text-red-500">{reason}</p>}
      </div>
    </div>
  );
}

function BasicForm({ onDone }: { onDone: () => void }) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");

  const mutation = useMutation({
    mutationFn: () => apiClient.post("/kyc/basic/submit", { fullName, phone, country, address }),
    onSuccess: onDone,
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    mutation.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
      {error && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-4">{error}</div>}

      <label className="text-xs font-medium text-slate-500 mb-1.5 block">Full Name</label>
      <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-3 text-sm" required />

      <label className="text-xs font-medium text-slate-500 mb-1.5 block">Contact Number</label>
      <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-3 text-sm" required />

      <label className="text-xs font-medium text-slate-500 mb-1.5 block">Country</label>
      <input value={country} onChange={(e) => setCountry(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-3 text-sm" required />

      <label className="text-xs font-medium text-slate-500 mb-1.5 block">Address</label>
      <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-3 mb-6 text-sm" required />

      <button type="submit" disabled={mutation.isPending} className="w-full bg-blue-600 text-white font-medium py-3 rounded-xl disabled:opacity-50">
        {mutation.isPending ? "Submitting..." : "Submit Basic Verification"}
      </button>
    </form>
  );
}

function AdvanceForm({ onDone }: { onDone: () => void }) {
  const [cnicFront, setCnicFront] = useState<File | null>(null);
  const [cnicBack, setCnicBack] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [error, setError] = useState("");

  const mutation = useMutation({
    mutationFn: () => {
      const formData = new FormData();
      formData.append("cnicFront", cnicFront!);
      formData.append("cnicBack", cnicBack!);
      formData.append("selfie", selfie!);
      return apiClient.post("/kyc/advance/submit", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    },
    onSuccess: onDone,
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!cnicFront || !cnicBack || !selfie) {
      setError("Please upload all three images");
      return;
    }
    mutation.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
      {error && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2.5 mb-4">{error}</div>}

      <ImageDropzone
        label="CNIC Front"
        hint="Front side of your CNIC, all text clearly readable"
        file={cnicFront}
        onChange={setCnicFront}
      />

      <ImageDropzone
        label="CNIC Back"
        hint="Back side of your CNIC, all text clearly readable"
        file={cnicBack}
        onChange={setCnicBack}
      />

      <ImageDropzone
        label="Selfie Holding CNIC"
        hint="Your face and CNIC must both be clearly visible"
        file={selfie}
        onChange={setSelfie}
      />

      <div className="mb-2" />

      <button type="submit" disabled={mutation.isPending} className="w-full bg-blue-600 text-white font-medium py-3 rounded-xl disabled:opacity-50">
        {mutation.isPending ? "Submitting..." : "Submit Advance Verification"}
      </button>
    </form>
  );
}

export default function KycPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: status, isLoading } = useQuery<KycStatus>({
    queryKey: ["kycStatus"],
    queryFn: async () => (await apiClient.get("/kyc/status")).data,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["kycStatus"] });
  const canDoAdvance = status?.basicVerificationStatus === "approved";

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="text-slate-600"><BackIcon /></button>
        <h1 className="text-lg font-semibold">Identity Verification</h1>
      </div>

      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}

      {!isLoading && status && (
        <>
          <div className="flex items-center gap-2 mb-2">
            <IdCardIcon />
            <h2 className="font-semibold text-slate-800 text-sm">Basic Verification</h2>
          </div>
          <StatusBadge status={status.basicVerificationStatus} reason={status.basicRejectionReason} />
          {(status.basicVerificationStatus === "none" || status.basicVerificationStatus === "rejected") && (
            <div className="mb-6"><BasicForm onDone={refresh} /></div>
          )}
          {status.basicVerificationStatus === "approved" && (
            <p className="text-xs text-slate-400 mb-6">Your Basic Verification is approved.</p>
          )}
          {status.basicVerificationStatus === "pending" && (
            <p className="text-xs text-slate-400 mb-6">
              Your details are submitted. This usually completes automatically within a minute.
            </p>
          )}

          <div className="flex items-center gap-2 mb-2">
            <IdCardIcon />
            <h2 className="font-semibold text-slate-800 text-sm">Advance Verification</h2>
          </div>

          {!canDoAdvance ? (
            <div className="bg-slate-50 rounded-xl p-4 text-center">
              <p className="text-xs text-slate-400">Complete Basic Verification first to unlock this step.</p>
            </div>
          ) : (
            <>
              <StatusBadge status={status.advanceVerificationStatus} reason={status.advanceRejectionReason} />
              {(status.advanceVerificationStatus === "none" || status.advanceVerificationStatus === "rejected") && (
                <AdvanceForm onDone={refresh} />
              )}
              {status.advanceVerificationStatus === "approved" && (
                <p className="text-xs text-slate-400">You are now eligible to withdraw funds.</p>
              )}
            </>
          )}

          <div className="bg-blue-50 rounded-xl p-4 mt-6">
            <p className="text-xs text-blue-700">
              Both Basic and Advance verification must be approved before you can withdraw funds.
            </p>
          </div>
        </>
      )}
    </div>
  );
}