"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { BackIcon, AddressIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { apiErrorMessage } from "@/lib/apiError";

interface WithdrawalAddress {
  _id: string;
  network: string;
  address: string;
  label: string;
  usableAfter: string;
}

export default function WithdrawalAddressesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [step, setStep] = useState<"form" | "otp">("form");
  const [network, setNetwork] = useState("TRC20");
  const [address, setAddress] = useState("");
  const [label, setLabel] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");

  const { data: addresses } = useQuery<WithdrawalAddress[]>({
    queryKey: ["withdrawalAddresses"],
    queryFn: async () => (await apiClient.get("/security/withdrawal-address")).data,
  });

  const requestOtp = useMutation({
    mutationFn: () => apiClient.post("/security/withdrawal-address/request-otp", { network, address, label }),
    onSuccess: () => setStep("otp"),
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const verify = useMutation({
    mutationFn: () => apiClient.post("/security/withdrawal-address/verify", { network, address, label, otp }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["withdrawalAddresses"] });
      setShowForm(false);
      setStep("form");
      setAddress("");
      setLabel("");
      setOtp("");
    },
    onError: (err) => setError(apiErrorMessage(err, "Something went wrong")),
  });

  const removeAddress = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/security/withdrawal-address/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["withdrawalAddresses"] }),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (step === "form") requestOtp.mutate();
    else verify.mutate();
  };

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="text-slate-600">
            <BackIcon />
          </button>
          <div className="flex items-center gap-2">
            <AddressIcon />
            <h1 className="text-lg font-semibold">Withdrawal Addresses</h1>
          </div>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-1 text-blue-600 text-sm font-medium">
          <PlusIcon /> Add
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-4">
          {error && <div className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2 mb-3">{error}</div>}

          {step === "form" ? (
            <>
              <label className="text-xs font-medium text-slate-500 mb-1.5 block">Network</label>
              <select
                value={network}
                onChange={(e) => setNetwork(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-3 text-sm"
              >
                <option value="TRC20">TRC20</option>
                <option value="ERC20">ERC20</option>
                <option value="BEP20">BEP20</option>
              </select>

              <label className="text-xs font-medium text-slate-500 mb-1.5 block">Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-3 text-sm"
                required
              />

              <label className="text-xs font-medium text-slate-500 mb-1.5 block">Label</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. My Binance Wallet"
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-4 text-sm"
                required
              />

              <button
                type="submit"
                disabled={requestOtp.isPending}
                className="w-full bg-blue-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
              >
                {requestOtp.isPending ? "Sending..." : "Send OTP"}
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-500 mb-3">Enter the OTP sent to your email to confirm this address.</p>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit code"
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 mb-4 text-sm"
                required
              />
              <button
                type="submit"
                disabled={verify.isPending}
                className="w-full bg-blue-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50"
              >
                {verify.isPending ? "Verifying..." : "Confirm Address"}
              </button>
            </>
          )}
        </form>
      )}

      {addresses?.length === 0 && !showForm && (
        <p className="text-slate-400 text-sm">No withdrawal addresses added yet</p>
      )}

      {addresses?.map((addr) => {
        const isLocked = new Date(addr.usableAfter) > new Date();
        return (
          <div key={addr._id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-3 flex justify-between items-center">
            <div>
              <p className="text-sm font-medium text-slate-800">{addr.label}</p>
              <p className="text-xs text-slate-400">
                {addr.network} — {addr.address.slice(0, 10)}...
              </p>
              {isLocked && (
                <p className="text-xs text-orange-500 mt-1">
                  Available after {new Date(addr.usableAfter).toLocaleString()}
                </p>
              )}
            </div>
            <button onClick={() => removeAddress.mutate(addr._id)} className="text-red-400">
              <TrashIcon />
            </button>
          </div>
        );
      })}
    </div>
  );
}