"use client";

import { useState, FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { apiErrorMessage } from "@/lib/apiError";
import { fmtDateTime, truncateMiddle } from "@/lib/format";
import {
  Page,
  HeaderIconButton,
  Field,
  Input,
  CodeInput,
  Select,
  Button,
  Icon,
  BottomSheet,
  ConfirmDialog,
  ListState,
  StatusPill,
  Notice,
  toast,
} from "@/components/ui";

interface WithdrawalAddress {
  _id: string;
  network: string;
  address: string;
  label: string;
  usableAfter: string;
}

const NETWORKS = [
  { value: "TRC20", label: "TRC20", sub: "Tron" },
  { value: "BEP20", label: "BEP20", sub: "BNB Smart Chain" },
  { value: "ERC20", label: "ERC20", sub: "Ethereum" },
];

export default function WithdrawalAddressesPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [step, setStep] = useState<"form" | "otp">("form");
  const [network, setNetwork] = useState("TRC20");
  const [address, setAddress] = useState("");
  const [label, setLabel] = useState("");
  const [otp, setOtp] = useState("");
  const [errors, setErrors] = useState<{ address?: string; label?: string; otp?: string }>({});
  const [toRemove, setToRemove] = useState<WithdrawalAddress | null>(null);

  const { data: addresses, isLoading, isError, refetch } = useQuery<WithdrawalAddress[]>({
    queryKey: ["withdrawalAddresses"],
    queryFn: async () => (await apiClient.get("/security/withdrawal-address")).data,
  });

  const closeForm = () => {
    setShowForm(false);
    setStep("form");
    setOtp("");
    setErrors({});
  };

  const requestOtp = useMutation({
    mutationFn: () => apiClient.post("/security/withdrawal-address/request-otp", { network, address, label }),
    onSuccess: () => {
      setStep("otp");
      toast.success("Code sent to your email");
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Something went wrong")),
  });

  const verify = useMutation({
    mutationFn: () => apiClient.post("/security/withdrawal-address/verify", { network, address, label, otp }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["withdrawalAddresses"] });
      closeForm();
      setAddress("");
      setLabel("");
      toast.success("Address added. It can be used after 24 hours.");
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Something went wrong")),
  });

  const removeAddress = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/security/withdrawal-address/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["withdrawalAddresses"] });
      setToRemove(null);
      toast.success("Address removed");
    },
    onError: (err) => {
      setToRemove(null);
      toast.error(apiErrorMessage(err, "Could not remove the address"));
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (step === "form") {
      const found: typeof errors = {};
      if (!address.trim()) found.address = "Required";
      if (!label.trim()) found.label = "Required";
      setErrors(found);
      if (Object.keys(found).length === 0) requestOtp.mutate();
    } else {
      if (otp.length !== 6) return setErrors({ otp: "Enter the 6-digit code" });
      verify.mutate();
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Address copied");
    } catch {
      toast.error("Could not copy the address");
    }
  };

  return (
    <Page
      title="Address book"
      backHref="/profile/security"
      right={<HeaderIconButton icon="plus" label="Add address" onClick={() => setShowForm(true)} />}
    >
      <ListState
        isLoading={isLoading}
        isError={isError && !addresses}
        onRetry={() => refetch()}
        isEmpty={(addresses || []).length === 0}
        empty={{
          title: "No addresses yet",
          description: "Add a wallet address to withdraw to. You can save up to 5.",
          action: (
            <Button block={false} onClick={() => setShowForm(true)}>
              <Icon name="plus" size={18} /> Add address
            </Button>
          ),
        }}
      >
        {addresses?.map((addr) => {
          const locked = new Date(addr.usableAfter) > new Date();
          return (
            <div key={addr._id} className="bg-card rounded-card p-4 mb-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[15px] font-semibold text-ink truncate">{addr.label}</span>
                  <StatusPill tone="info">{addr.network}</StatusPill>
                </div>
                <button
                  type="button"
                  onClick={() => setToRemove(addr)}
                  aria-label={`Remove ${addr.label}`}
                  className="w-9 h-9 -mr-2 flex items-center justify-center rounded-full text-ink-2 active:bg-white"
                >
                  <Icon name="trash" size={18} />
                </button>
              </div>
              <button
                type="button"
                onClick={() => copy(addr.address)}
                className="w-full flex items-center gap-2 bg-white rounded-field px-3 py-2 text-left"
              >
                <span className="flex-1 font-mono text-[12px] text-ink break-all">{addr.address}</span>
                <Icon name="copy" size={16} className="text-primary" />
              </button>
              {locked && (
                <p className="text-[12px] text-warning-ink mt-2 flex items-center gap-1">
                  <Icon name="clock" size={14} /> Usable after <span className="num">{fmtDateTime(addr.usableAfter)}</span>
                </p>
              )}
            </div>
          );
        })}
      </ListState>

      <BottomSheet open={showForm} onClose={closeForm} title={step === "form" ? "Add address" : "Confirm address"}>
        <form onSubmit={handleSubmit} noValidate>
          {step === "form" ? (
            <>
              <Field label="Network">
                <Select value={network} onChange={setNetwork} options={NETWORKS} title="Select network" />
              </Field>
              <Field label="Address" error={errors.address}>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={network === "TRC20" ? "Starts with T" : "Starts with 0x"}
                  className="font-mono text-[13px]"
                  autoComplete="off"
                  error={!!errors.address}
                />
              </Field>
              <Field label="Label" error={errors.label} className="mb-5">
                <Input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. My Binance wallet"
                  maxLength={40}
                  error={!!errors.label}
                />
              </Field>
              <Button type="submit" loading={requestOtp.isPending}>
                Send code to email
              </Button>
            </>
          ) : (
            <>
              <div className="bg-card rounded-card px-3 py-2.5 mb-4">
                <p className="text-[12px] text-ink-2">
                  {label} · {network}
                </p>
                <p className="font-mono text-[12px] text-ink break-all mt-0.5">{truncateMiddle(address, 12, 10)}</p>
              </div>
              <Field label="Email code" error={errors.otp} className="mb-4">
                <CodeInput value={otp} onChange={setOtp} error={!!errors.otp} autoFocus />
              </Field>
              <Notice tone="warning" className="mb-5">
                A new address can be used for withdrawals 24 hours after it is added.
              </Notice>
              <Button type="submit" loading={verify.isPending}>
                Confirm address
              </Button>
              <Button variant="ghost" className="mt-1" onClick={() => setStep("form")}>
                Edit details
              </Button>
            </>
          )}
        </form>
      </BottomSheet>

      <ConfirmDialog
        open={!!toRemove}
        onClose={() => setToRemove(null)}
        onConfirm={() => toRemove && removeAddress.mutate(toRemove._id)}
        loading={removeAddress.isPending}
        tone="danger"
        icon="trash"
        title="Remove this address?"
        message={toRemove ? `${toRemove.label} (${toRemove.network}) will be removed from your address book.` : undefined}
        confirmLabel="Remove"
      />
    </Page>
  );
}
