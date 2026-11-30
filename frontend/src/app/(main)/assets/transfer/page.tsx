"use client";

import { useState, FormEvent, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { apiErrorMessage } from "@/lib/apiError";
import { fmtAmount } from "@/lib/format";
import { Page, Field, AmountInput, Select, Button, Icon, Notice, InfoRow, CoinIcon, toast } from "@/components/ui";

interface WalletData {
  fundingBalance: number;
  tradingBalance: number;
  pendingVolumeRemaining: number;
}

type Direction = "funding_to_trading" | "trading_to_funding";

const WALLET_NAMES = { funding: "Funding wallet", trading: "Trading wallet" };

export default function TransferPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [direction, setDirection] = useState<Direction>("funding_to_trading");
  const [spin, setSpin] = useState(0);

  const { data: wallet } = useQuery<WalletData>({
    queryKey: ["wallet"],
    queryFn: async () => (await apiClient.get("/wallet")).data,
  });

  const mutation = useMutation({
    mutationFn: () => apiClient.post("/wallet/transfer", { amount: parseFloat(amount), direction }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      toast.success("Transfer successful");
      router.push("/assets");
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Something went wrong")),
  });

  const from = direction === "funding_to_trading" ? "funding" : "trading";
  const to = from === "funding" ? "trading" : "funding";
  const availableBalance = from === "funding" ? wallet?.fundingBalance || 0 : wallet?.tradingBalance || 0;
  const hasPendingVolume = (wallet?.pendingVolumeRemaining || 0) > 0;
  const num = parseFloat(amount) || 0;
  const overBalance = num > availableBalance;
  const valid = num > 0 && !overBalance;

  const swap = () => {
    setDirection(direction === "funding_to_trading" ? "trading_to_funding" : "funding_to_trading");
    setAmount("");
    setSpin((s) => s + 180);
  };

  // floor: rounding up used to make the amount larger than the balance
  const handleMax = () => setAmount((Math.floor(availableBalance * 100) / 100).toFixed(2));

  // Live preview of the fee and the amount received
  const preview = useMemo(() => {
    if (!num) return null;
    if (direction === "funding_to_trading") return { fee: 0, netAmount: num };
    const fee = hasPendingVolume ? num * 0.25 : 0;
    return { fee, netAmount: num - fee };
  }, [num, direction, hasPendingVolume]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) mutation.mutate();
  };

  const walletRow = (key: "funding" | "trading", label: string, icon: string) => (
    <div className="flex items-center gap-3 h-14">
      <span className="w-12 text-[12px] text-ink-2">{label}</span>
      <Icon name={icon} size={18} className={label === "From" ? "text-danger" : "text-success"} />
      <span className="flex-1 text-[15px] font-medium text-ink">{WALLET_NAMES[key]}</span>
    </div>
  );

  return (
    <Page title="Transfer" backHref="/assets">
      <form onSubmit={handleSubmit} noValidate>
        <Field label="Coin">
          <Select
            value="USDT"
            onChange={() => {}}
            options={[{ value: "USDT", label: "USDT", icon: <CoinIcon symbol="USDT" size={24} /> }]}
          />
        </Field>

        <div className="relative bg-card rounded-card px-4 mb-4">
          {walletRow(from, "From", "arrow-down")}
          <div className="h-px bg-line mr-14" />
          {walletRow(to, "To", "arrow-up")}
          <button
            type="button"
            onClick={swap}
            aria-label="Swap wallets"
            className="absolute right-3 top-1/2 w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center shadow-[0_4px_12px_rgba(22,119,255,0.35)] transition-transform duration-300"
            style={{ transform: `translateY(-50%) rotate(${spin}deg)` }}
          >
            <Icon name="swap" size={20} />
          </button>
        </div>

        <Field
          label="Amount"
          error={overBalance ? "Insufficient balance" : undefined}
          hint={
            availableBalance <= 0 && wallet ? (
              <span className="text-warning-ink">No balance in this wallet</span>
            ) : undefined
          }
          className="mb-2"
        >
          <AmountInput value={amount} onChange={setAmount} onMax={handleMax} error={overBalance} />
        </Field>
        <p className="text-[12px] text-ink-2 mb-4 num">
          Available: <span className="text-ink font-medium">{fmtAmount(availableBalance)} USDT</span>
        </p>

        {hasPendingVolume && (
          <Notice tone="warning" title={`Pending volume: ${fmtAmount(wallet?.pendingVolumeRemaining)} USDT`} className="mb-4">
            A 25% platform fee applies on Trading → Funding transfers until this pending volume is cleared by trade profits.
          </Notice>
        )}

        {preview && direction === "trading_to_funding" && (
          <div className="bg-card rounded-card px-4 py-2 mb-4">
            <InfoRow label="Transfer amount" value={`${fmtAmount(num)} USDT`} />
            <InfoRow
              label={hasPendingVolume ? "Platform fee (25%)" : "Platform fee"}
              value={hasPendingVolume ? `-${fmtAmount(preview.fee)} USDT` : "0.00 USDT"}
              valueClassName={hasPendingVolume ? "text-danger" : "text-success"}
            />
            <div className="border-t border-line mt-1 pt-1">
              <InfoRow label="You will receive" value={`${fmtAmount(preview.netAmount)} USDT`} valueClassName="text-primary" bold />
            </div>
          </div>
        )}

        <Button type="submit" disabled={!valid} loading={mutation.isPending}>
          {mutation.isPending ? "Transferring..." : "Transfer"}
        </Button>

        <p className="text-[12px] text-ink-2 text-center mt-3">
          Transfers between your own wallets are instant.
          {direction === "funding_to_trading" ? " Funding → Trading is free." : ""}
        </p>
      </form>
    </Page>
  );
}
