"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { apiErrorMessage } from "@/lib/apiError";
import { fmtAmount, fmtDateTime, truncateMiddle } from "@/lib/format";
import {
  Page,
  HeaderIconButton,
  Field,
  AmountInput,
  PasswordInput,
  CodeInput,
  Select,
  Button,
  Icon,
  Notes,
  InfoRow,
  CoinIcon,
  ListSkeleton,
  EmptyState,
  toast,
} from "@/components/ui";

// Same rules as the backend
const MIN_WITHDRAWAL = 10;
const FEE_PERCENT = 0.05;
const NETWORKS = ["TRC20", "BEP20", "ERC20"];

interface WithdrawalAddress {
  _id: string;
  network: string;
  address: string;
  label: string;
  usableAfter?: string;
}

type Errors = Partial<Record<"amount" | "address" | "password" | "code", string>>;

export default function WithdrawPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [network, setNetwork] = useState("");
  const [addressId, setAddressId] = useState("");
  const [fundingPassword, setFundingPassword] = useState("");
  const [twoFACode, setTwoFACode] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  // Users with 2FA turned on must confirm each withdrawal with their authenticator code
  const { data: me } = useQuery<{ isTwoFAEnabled: boolean }>({
    queryKey: ["me"],
    queryFn: async () => (await apiClient.get("/auth/me")).data,
  });
  const needs2FA = !!me?.isTwoFAEnabled;

  const { data: wallet } = useQuery<{ fundingBalance: number }>({
    queryKey: ["wallet"],
    queryFn: async () => (await apiClient.get("/wallet")).data,
  });

  const { data: addresses, isLoading } = useQuery<WithdrawalAddress[]>({
    queryKey: ["withdrawalAddresses"],
    queryFn: async () => (await apiClient.get("/security/withdrawal-address")).data,
  });

  // Start on the network of the first saved address
  if (!network && addresses && addresses.length > 0) setNetwork(addresses[0].network);

  const mutation = useMutation({
    mutationFn: () =>
      apiClient.post("/withdrawal", {
        amount: parseFloat(amount),
        withdrawalAddressId: addressId,
        fundingPassword,
        ...(needs2FA && { twoFACode }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      queryClient.invalidateQueries({ queryKey: ["myWithdrawals"] });
      toast.success("Withdrawal submitted. Pending review.");
      router.push("/assets/withdrawals");
    },
    onError: (err) => {
      const message = apiErrorMessage(err, "Something went wrong");
      if (/funding password/i.test(message)) setErrors({ password: message });
      else if (/2fa/i.test(message)) setErrors({ code: message });
      toast.error(message);
    },
  });

  const available = wallet?.fundingBalance || 0;
  const num = parseFloat(amount) || 0;
  const fee = Math.round(num * FEE_PERCENT * 100) / 100;
  const receive = Math.max(0, num - fee);
  const networkAddresses = (addresses || []).filter((a) => a.network === network);

  const validate = (): Errors => {
    const e: Errors = {};
    if (!amount) e.amount = "Required";
    else if (num < MIN_WITHDRAWAL) e.amount = "Below minimum withdrawal";
    else if (num > available) e.amount = "Insufficient balance";
    if (!addressId) e.address = "Required";
    if (!fundingPassword) e.password = "Required";
    if (needs2FA && twoFACode.length !== 6) e.code = "Enter the 6-digit code";
    return e;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length === 0) mutation.mutate();
  };

  const clear = (key: keyof Errors) => errors[key] && setErrors({ ...errors, [key]: undefined });

  const addAddress = (
    <button
      type="button"
      onClick={() => router.push("/profile/security/addresses")}
      className="text-[12px] font-semibold text-primary flex items-center gap-0.5"
    >
      <Icon name="plus" size={14} strokeWidth={2.4} /> Add address
    </button>
  );

  return (
    <Page
      title="Withdraw"
      backHref="/assets"
      right={<HeaderIconButton icon="records" label="Withdrawal records" onClick={() => router.push("/assets/withdrawals")} />}
    >
      {isLoading ? (
        <ListSkeleton rows={4} height="h-12" />
      ) : !addresses || addresses.length === 0 ? (
        <EmptyState
          title="No withdrawal address yet"
          description="Add and confirm an address before you can withdraw."
          action={
            <Button block={false} onClick={() => router.push("/profile/security/addresses")}>
              <Icon name="plus" size={18} /> Add address
            </Button>
          }
        />
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          <Field label="Coin">
            <Select
              value="USDT"
              onChange={() => {}}
              options={[{ value: "USDT", label: "USDT", icon: <CoinIcon symbol="USDT" size={24} /> }]}
            />
          </Field>

          <Field label="Network">
            <Select
              value={network}
              onChange={(v) => {
                setNetwork(v);
                setAddressId("");
              }}
              title="Select network"
              options={NETWORKS.map((n) => {
                const count = (addresses || []).filter((a) => a.network === n).length;
                return { value: n, label: n, sub: count ? `${count} saved address${count > 1 ? "es" : ""}` : "No saved address" };
              })}
            />
          </Field>

          <Field label="Withdrawal address" right={addAddress} error={errors.address}>
            {networkAddresses.length === 0 ? (
              <div className="h-12 rounded-field bg-card px-3.5 flex items-center text-[13px] text-ink-2">
                No saved address on {network}
              </div>
            ) : (
              <Select
                value={addressId}
                onChange={(v) => {
                  setAddressId(v);
                  clear("address");
                }}
                placeholder="Select an address"
                title="Withdrawal address"
                error={!!errors.address}
                options={networkAddresses.map((a) => {
                  const locked = a.usableAfter && new Date(a.usableAfter) > new Date();
                  return {
                    value: a._id,
                    label: a.label,
                    sub: locked
                      ? `${truncateMiddle(a.address, 8, 6)} · usable after ${fmtDateTime(a.usableAfter!)}`
                      : truncateMiddle(a.address, 10, 8),
                  };
                })}
                footer={<div className="pt-3 flex justify-center">{addAddress}</div>}
              />
            )}
          </Field>

          <Field
            label="Amount"
            right={
              <>
                Available: <span className="text-ink font-medium">{fmtAmount(available)} USDT</span>
              </>
            }
            error={errors.amount}
          >
            <AmountInput
              value={amount}
              onChange={(v) => {
                setAmount(v);
                clear("amount");
              }}
              onMax={() => {
                setAmount((Math.floor(available * 100) / 100).toFixed(2));
                clear("amount");
              }}
              placeholder={`Min ${MIN_WITHDRAWAL}`}
              error={!!errors.amount}
            />
          </Field>

          <Field label="Funding password" error={errors.password}>
            <PasswordInput
              value={fundingPassword}
              onChange={(e) => {
                setFundingPassword(e.target.value);
                clear("password");
              }}
              placeholder="Enter funding password"
              autoComplete="off"
              error={!!errors.password}
            />
          </Field>

          {needs2FA && (
            <Field label="2FA code" error={errors.code}>
              <CodeInput
                value={twoFACode}
                onChange={(v) => {
                  setTwoFACode(v);
                  clear("code");
                }}
                error={!!errors.code}
              />
            </Field>
          )}

          <div className="bg-card rounded-card px-4 py-2 mb-5">
            <InfoRow label="Fee (5%)" value={`${fmtAmount(fee)} USDT`} />
            <InfoRow label="You will receive" value={`${fmtAmount(receive)} USDT`} valueClassName="text-primary" bold />
          </div>

          <Button type="submit" loading={mutation.isPending}>
            {mutation.isPending ? "Submitting..." : "Withdraw"}
          </Button>

          <div className="mt-5">
            <Notes
              items={[
                "Each withdrawal is reviewed by our team before it is sent. The amount leaves your available balance right away and is returned if the request is rejected.",
                `Minimum withdrawal is ${MIN_WITHDRAWAL} USDT.`,
                "The fee is 5% of the withdrawal amount.",
                "You need approved Basic and Advance verification and a funding password.",
                "A newly added address can be used after 24 hours. Withdrawals also pause for 24 hours after a password reset or a funding password change.",
              ]}
            />
          </div>
        </form>
      )}
    </Page>
  );
}
