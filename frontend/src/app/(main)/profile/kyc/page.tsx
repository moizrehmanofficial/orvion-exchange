"use client";

import { useState, FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { apiErrorMessage } from "@/lib/apiError";
import ImageDropzone from "@/components/ImageDropzone";
import { Page, Field, Input, Button, Icon, StatusPill, Notice, Skeleton, toast, PillTone } from "@/components/ui";

type Status = "none" | "pending" | "approved" | "rejected";

interface KycStatus {
  basicVerificationStatus: Status;
  basicRejectionReason?: string;
  advanceVerificationStatus: Status;
  advanceRejectionReason?: string;
}

const STATUS: Record<Status, { label: string; tone: PillTone; icon?: string }> = {
  none: { label: "Not started", tone: "neutral" },
  pending: { label: "In review", tone: "warning", icon: "clock" },
  approved: { label: "Verified", tone: "success", icon: "check" },
  rejected: { label: "Rejected", tone: "danger", icon: "close" },
};

function StepCard({
  step,
  title,
  sub,
  status,
  locked,
  children,
}: {
  step: number;
  title: string;
  sub: string;
  status: Status;
  locked?: boolean;
  children?: React.ReactNode;
}) {
  const s = STATUS[status];
  return (
    <div className={`bg-card rounded-card p-4 mb-4 ${locked ? "opacity-70" : ""}`}>
      <div className="flex items-center gap-3">
        <span
          className={`w-9 h-9 rounded-full flex items-center justify-center text-[14px] font-bold ${
            status === "approved" ? "bg-success text-white" : "bg-white text-primary"
          }`}
        >
          {status === "approved" ? <Icon name="check" size={18} strokeWidth={2.6} /> : step}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-[15px] font-semibold text-ink">{title}</p>
          <p className="text-[12px] text-ink-2">{sub}</p>
        </div>
        {locked ? (
          <span className="text-ink-3">
            <Icon name="lock" size={18} />
          </span>
        ) : (
          <StatusPill tone={s.tone} icon={s.icon}>
            {s.label}
          </StatusPill>
        )}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

function BasicForm({ onDone }: { onDone: () => void }) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [address, setAddress] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: () => apiClient.post("/kyc/basic/submit", { fullName, phone, country, address }),
    onSuccess: () => {
      toast.success("Basic verification submitted");
      onDone();
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Something went wrong")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!fullName.trim()) found.fullName = "Required";
    if (!phone.trim()) found.phone = "Required";
    else if (!/^[+\d\s()-]{6,30}$/.test(phone.trim())) found.phone = "Enter a valid phone number";
    if (!country.trim()) found.country = "Required";
    if (!address.trim()) found.address = "Required";
    setErrors(found);
    if (Object.keys(found).length === 0) mutation.mutate();
  };

  const input = (key: string, label: string, value: string, set: (v: string) => void, max: number, type = "text") => (
    <Field label={label} error={errors[key]} className="mb-3">
      <Input
        type={type}
        value={value}
        onChange={(e) => set(e.target.value)}
        error={!!errors[key]}
        className="bg-white"
        maxLength={max}
      />
    </Field>
  );

  return (
    <form onSubmit={handleSubmit} noValidate>
      {input("fullName", "Full name", fullName, setFullName, 100)}
      {input("phone", "Contact number", phone, setPhone, 30, "tel")}
      {input("country", "Country", country, setCountry, 60)}
      {input("address", "Address", address, setAddress, 300)}
      <Button type="submit" loading={mutation.isPending} className="mt-2">
        Submit basic verification
      </Button>
    </form>
  );
}

function AdvanceForm({ onDone }: { onDone: () => void }) {
  const [cnicFront, setCnicFront] = useState<File | null>(null);
  const [cnicBack, setCnicBack] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [missing, setMissing] = useState(false);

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
    onSuccess: () => {
      toast.success("Documents submitted for review");
      onDone();
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Something went wrong")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!cnicFront || !cnicBack || !selfie) {
      setMissing(true);
      return;
    }
    setMissing(false);
    mutation.mutate();
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <ImageDropzone label="CNIC front" hint="Front side of your CNIC, all text clearly readable" file={cnicFront} onChange={setCnicFront} />
      <ImageDropzone label="CNIC back" hint="Back side of your CNIC, all text clearly readable" file={cnicBack} onChange={setCnicBack} />
      <ImageDropzone label="Selfie holding your CNIC" hint="Your face and CNIC must both be clearly visible" file={selfie} onChange={setSelfie} />
      {missing && <p className="text-[12px] text-danger mb-3">Please upload all three images</p>}
      <Button type="submit" loading={mutation.isPending}>
        Submit advance verification
      </Button>
    </form>
  );
}

export default function KycPage() {
  const queryClient = useQueryClient();

  const { data: status, isLoading } = useQuery<KycStatus>({
    queryKey: ["kycStatus"],
    queryFn: async () => (await apiClient.get("/kyc/status")).data,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["kycStatus"] });
  const basic = status?.basicVerificationStatus ?? "none";
  const advance = status?.advanceVerificationStatus ?? "none";
  const canDoAdvance = basic === "approved";

  return (
    <Page title="Identity verification" backHref="/profile">
      {isLoading || !status ? (
        <div className="space-y-4">
          <Skeleton className="h-20 rounded-card" />
          <Skeleton className="h-20 rounded-card" />
        </div>
      ) : (
        <>
          <StepCard step={1} title="Basic verification" sub="Name, phone, country and address" status={basic}>
            {basic !== "approved" && (
              <>
            {basic === "rejected" && status.basicRejectionReason && (
              <Notice tone="danger" className="mb-3">
                {status.basicRejectionReason}
              </Notice>
            )}
            {(basic === "none" || basic === "rejected") && <BasicForm onDone={refresh} />}
            {basic === "pending" && (
              <p className="text-[12px] text-ink-2">Your details are submitted. This usually completes within a minute.</p>
            )}
              </>
            )}
          </StepCard>

          <StepCard
            step={2}
            title="Advance verification"
            sub={canDoAdvance ? "CNIC photos and a selfie" : "Complete basic verification first"}
            status={advance}
            locked={!canDoAdvance}
          >
            {canDoAdvance && (
              <>
                {advance === "rejected" && status.advanceRejectionReason && (
                  <Notice tone="danger" className="mb-3">
                    {status.advanceRejectionReason}
                  </Notice>
                )}
                {(advance === "none" || advance === "rejected") && <AdvanceForm onDone={refresh} />}
                {advance === "pending" && (
                  <p className="text-[12px] text-ink-2">Our team is reviewing your documents. You will get a notification when it is done.</p>
                )}
                {advance === "approved" && <p className="text-[12px] text-ink-2">You are now eligible to withdraw funds.</p>}
              </>
            )}
          </StepCard>

          <Notice tone="info">Both basic and advance verification must be approved before you can withdraw funds.</Notice>
        </>
      )}
    </Page>
  );
}
