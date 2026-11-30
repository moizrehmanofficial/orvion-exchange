"use client";

import { useState, useEffect, useRef, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QRCodeCanvas } from "qrcode.react";
import { apiClient } from "@/lib/apiClient";
import { apiErrorMessage } from "@/lib/apiError";
import { fmtAmount } from "@/lib/format";
import {
  Page,
  HeaderIconButton,
  Field,
  AmountInput,
  Select,
  Button,
  Icon,
  Notes,
  Notice,
  InfoRow,
  CoinIcon,
  Skeleton,
  ConfirmDialog,
  toast,
} from "@/components/ui";

const MIN_DEPOSIT = 50;
const MAX_DEPOSIT = 100000;

// Same estimates the backend adds to the payment
const NETWORKS = [
  { value: "TRC20", label: "TRC20", sub: "Tron · network fee about 1 USDT" },
  { value: "BEP20", label: "BEP20", sub: "BNB Smart Chain · network fee about 0.01 USDT" },
  { value: "ERC20", label: "ERC20", sub: "Ethereum · network fee about 5 USDT" },
];

interface DepositResult {
  payAddress: string;
  amount: number;
  estimatedNetworkFee: number;
  totalToSend: number;
  network: string;
  currency: string;
  transactionId: string;
  expiresAt: string;
}

function SuccessOverlay({ amount, onDismiss, onViewHistory }: { amount: number; onDismiss: () => void; onViewHistory: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex justify-center bg-white">
      <div className="w-full max-w-[480px] flex flex-col items-center justify-center p-8 text-center animate-pop-in">
        <div className="relative w-20 h-20 mb-5">
          <span className="absolute inset-0 rounded-full bg-success/30 animate-ping" />
          <div className="relative w-20 h-20 rounded-full bg-success-tint flex items-center justify-center">
            <div className="w-14 h-14 rounded-full bg-success text-white flex items-center justify-center">
              <Icon name="check" size={30} strokeWidth={2.6} />
            </div>
          </div>
        </div>
        <h2 className="text-lg font-semibold text-ink mb-1">Deposit confirmed</h2>
        <p className="text-sm text-ink-2 mb-8">
          <span className="num font-semibold text-ink">{fmtAmount(amount)} USDT</span> has been credited to your funding wallet.
        </p>
        <Button onClick={onViewHistory}>View deposit records</Button>
        <Button variant="ghost" className="mt-2" onClick={onDismiss}>
          Done
        </Button>
      </div>
    </div>
  );
}

export default function DepositPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [network, setNetwork] = useState("TRC20");
  const [amountError, setAmountError] = useState("");
  const [remaining, setRemaining] = useState("");
  const [expired, setExpired] = useState(false);
  const [result, setResult] = useState<DepositResult | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const qrWrap = useRef<HTMLDivElement>(null);

  const { data: activeData, isLoading: checkingActive } = useQuery({
    queryKey: ["activeDeposit"],
    queryFn: async () => (await apiClient.get("/deposit/active")).data,
  });

  // Show an already active deposit as soon as it loads (adjusting state during render, not in an effect)
  const [loadedActive, setLoadedActive] = useState<typeof activeData>(undefined);
  if (activeData !== loadedActive) {
    setLoadedActive(activeData);
    if (activeData?.activeDeposit) {
      setResult(activeData.activeDeposit);
      setExpired(false);
    }
  }

  const mutation = useMutation({
    mutationFn: () => apiClient.post("/deposit", { amount: parseFloat(amount), network }),
    onSuccess: (res) => {
      setResult(res.data);
      setExpired(false);
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Something went wrong")),
  });

  const cancelMutation = useMutation({
    mutationFn: () => apiClient.post(`/deposit/${result!.transactionId}/cancel`),
    onSuccess: () => {
      setConfirmCancel(false);
      setResult(null);
      setExpired(false);
      queryClient.invalidateQueries({ queryKey: ["activeDeposit"] });
      toast.success("Deposit request cancelled");
    },
    onError: (err) => {
      setConfirmCancel(false);
      toast.error(apiErrorMessage(err, "Could not cancel the deposit"));
    },
  });

  const { data: statusData } = useQuery({
    queryKey: ["depositStatus", result?.transactionId],
    queryFn: async () => (await apiClient.get(`/deposit/${result!.transactionId}/status`)).data,
    enabled: !!result,
    refetchInterval: (query) => {
      const s = query.state.data?.status;
      if (s === "pending") return 4000;
      if (s === "underpaid") return 10000;
      return false;
    },
  });

  useEffect(() => {
    if (!result?.expiresAt) return;
    const interval = setInterval(() => {
      const diff = new Date(result.expiresAt).getTime() - Date.now();
      if (diff <= 0) {
        setExpired(true);
        setRemaining("00:00");
        clearInterval(interval);
        return;
      }
      const minutes = Math.floor(diff / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setRemaining(`${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`);
    }, 1000);
    return () => clearInterval(interval);
  }, [result?.expiresAt]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const n = parseFloat(amount);
    if (!amount) return setAmountError("Required");
    if (!(n >= MIN_DEPOSIT)) return setAmountError(`Minimum deposit is ${MIN_DEPOSIT} USDT`);
    if (n > MAX_DEPOSIT) return setAmountError(`Maximum deposit is ${MAX_DEPOSIT.toLocaleString("en-US")} USDT`);
    setAmountError("");
    mutation.mutate();
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.payAddress);
      toast.success("Address copied");
    } catch {
      toast.error("Could not copy. Please copy the address manually.");
    }
  };

  const handleSaveQr = () => {
    const canvas = qrWrap.current?.querySelector("canvas");
    if (!canvas || !result) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `deposit-${result.network}-${result.payAddress.slice(-6)}.png`;
    a.click();
  };

  const handleStartNew = () => {
    setResult(null);
    setExpired(false);
    queryClient.invalidateQueries({ queryKey: ["activeDeposit"] });
  };

  const isUnderpaid = statusData?.status === "underpaid";
  const showSuccess = statusData?.status === "approved";
  const showResult = !!result && !showSuccess && (!expired || isUnderpaid);
  const showExpired = expired && !showResult && !showSuccess;

  // When the overlay is dismissed the user goes Home, instead of getting stuck on the old QR screen
  const handleDismissSuccess = () => {
    setResult(null);
    router.push("/home");
  };

  const net = result?.network || network;
  const notes = [
    <>Send only <b className="text-ink">USDT</b> on the <b className="text-ink">{net}</b> network to this address.</>,
    `Minimum deposit is ${MIN_DEPOSIT} USDT; maximum is ${MAX_DEPOSIT.toLocaleString("en-US")} USDT.`,
    "Send the exact total shown, including the network fee. The address is valid for 60 minutes.",
    "Your balance updates automatically once the payment is confirmed on the blockchain.",
    "Deposits sent on the wrong network or as a different coin cannot be recovered.",
  ];

  return (
    <Page
      title="Deposit"
      backHref="/assets"
      right={<HeaderIconButton icon="records" label="Deposit records" onClick={() => router.push("/assets/history")} />}
    >
      {checkingActive ? (
        <div className="space-y-4">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : showResult ? (
        <>
          <div className="bg-card rounded-card p-4 mb-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[13px] text-ink-2">Total to send</span>
              <span className="flex items-center gap-1 text-[12px] font-medium text-warning-ink bg-warning-tint rounded-full h-6 px-2.5">
                <Icon name="clock" size={14} /> <span className="num">{remaining || "--:--"}</span>
              </span>
            </div>
            <p className="num text-[26px] leading-8 font-bold text-ink">
              {fmtAmount(result!.totalToSend ?? result!.amount + result!.estimatedNetworkFee)}{" "}
              <span className="text-[15px] font-semibold text-ink-2">{result!.currency}</span>
            </p>
            <div className="mt-2 pt-2 border-t border-line">
              <InfoRow label="Deposit amount" value={`${fmtAmount(result!.amount)} USDT`} />
              <InfoRow label="Network fee (estimate)" value={`${fmtAmount(result!.estimatedNetworkFee)} USDT`} />
              <InfoRow label="Network" value={result!.network} />
            </div>
          </div>

          {isUnderpaid && (
            <Notice tone="warning" title="Payment under review" className="mb-4">
              We received less than the requested amount. Our team is reviewing it and will update your balance soon.
            </Notice>
          )}

          <div className="flex flex-col items-center mb-4">
            <div ref={qrWrap} className="p-3 bg-white rounded-card border border-line mb-3">
              <QRCodeCanvas value={result!.payAddress} size={200} marginSize={1} />
            </div>
            <p className="text-[12px] text-ink-2 mb-1.5">Deposit address ({result!.network})</p>
            <div className="w-full flex items-center gap-2 bg-card rounded-field px-3 py-2.5">
              <p className="flex-1 font-mono text-[13px] text-ink break-all leading-5">{result!.payAddress}</p>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy address"
                className="w-9 h-9 shrink-0 rounded-field bg-white text-primary flex items-center justify-center"
              >
                <Icon name="copy" size={18} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-5">
            <Button variant="secondary" onClick={handleSaveQr}>
              <Icon name="download" size={18} /> Save QR
            </Button>
            <Button variant="primary" onClick={handleCopy}>
              <Icon name="copy" size={18} /> Copy address
            </Button>
          </div>

          <Notes items={notes} />

          {!isUnderpaid && (
            <Button variant="danger-soft" className="mt-5" onClick={() => setConfirmCancel(true)}>
              Cancel this deposit request
            </Button>
          )}
        </>
      ) : showExpired ? (
        <div className="flex flex-col items-center text-center py-10">
          <div className="w-14 h-14 rounded-full bg-warning-tint text-warning-ink flex items-center justify-center mb-4">
            <Icon name="clock" size={28} />
          </div>
          <p className="text-[15px] font-semibold text-ink mb-1">This request has expired</p>
          <p className="text-[13px] text-ink-2 mb-6">Start a new deposit if you still want to add funds.</p>
          <Button onClick={handleStartNew}>Start new deposit</Button>
        </div>
      ) : !showSuccess ? (
        <form onSubmit={handleSubmit} noValidate>
          <Field label="Coin">
            <Select
              value="USDT"
              onChange={() => {}}
              options={[{ value: "USDT", label: "USDT", sub: "Tether", icon: <CoinIcon symbol="USDT" size={24} /> }]}
            />
          </Field>

          <Field label="Network">
            <Select value={network} onChange={setNetwork} options={NETWORKS} title="Select network" />
          </Field>

          <Field
            label="Amount"
            error={amountError}
            hint={`Min ${MIN_DEPOSIT} · Max ${MAX_DEPOSIT.toLocaleString("en-US")} USDT. A small network fee is added on top.`}
          >
            <AmountInput
              value={amount}
              onChange={(v) => {
                setAmount(v);
                if (amountError) setAmountError("");
              }}
              error={!!amountError}
              placeholder={`Min ${MIN_DEPOSIT}`}
            />
          </Field>

          <Notice tone="info" className="mb-5">
            Your first deposit earns a 5% bonus. If someone referred you, they earn 5% too.
          </Notice>

          <Button type="submit" loading={mutation.isPending}>
            {mutation.isPending ? "Generating address..." : "Get deposit address"}
          </Button>

          <div className="mt-5">
            <Notes items={notes} />
          </div>
        </form>
      ) : null}

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => cancelMutation.mutate()}
        loading={cancelMutation.isPending}
        tone="danger"
        title="Cancel this deposit?"
        message="Do not send any funds to this address after cancelling."
        confirmLabel="Cancel deposit"
        cancelLabel="Keep it"
      />

      {showSuccess && result && (
        <SuccessOverlay
          amount={statusData?.amount ?? result.amount}
          onDismiss={handleDismissSuccess}
          onViewHistory={() => router.push("/assets/history")}
        />
      )}
    </Page>
  );
}
