"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { BackIcon, CopyIcon } from "@/components/icons";

interface DirectReferral {
  _id: string;
  fullName: string;
  username: string;
  kycStatus: string;
  createdAt: string;
}

interface ReferralInfo {
  referralCode: string;
  directReferralCount: number;
  totalTeamSize: number;
  totalReferralEarnings: number;
  level: number;
  levelLabel: string;
  nextLevelLabel: string | null;
  referralsToNextLevel: number;
  directReferrals: DirectReferral[];
}

export default function ReferralsPage() {
  const router = useRouter();
  const [copied, setCopied] = useState(false);

  const { data, isLoading } = useQuery<ReferralInfo>({
    queryKey: ["referralInfo"],
    queryFn: async () => (await apiClient.get("/referral/me")).data,
  });

  const referralLink = data?.referralCode
    ? `${window.location.origin}/register?ref=${data.referralCode}`
    : "";

  const handleCopy = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="text-slate-600">
          <BackIcon />
        </button>
        <h1 className="text-lg font-semibold">Referrals</h1>
      </div>

      <div className="bg-gradient-to-br from-blue-600 to-blue-500 text-white rounded-2xl p-5 mb-4">
        <div className="flex justify-between items-start mb-3">
          <div>
            <p className="text-sm opacity-80">Your Referral Code</p>
            <p className="text-2xl font-bold mt-1 tracking-wider">
              {isLoading ? "..." : data?.referralCode}
            </p>
          </div>
          <span className="bg-white/20 text-xs font-semibold px-3 py-1.5 rounded-full">
            {data?.levelLabel || "Level 0"}
          </span>
        </div>

        {data?.nextLevelLabel && (
          <p className="text-xs opacity-80 mb-3">
            {data.referralsToNextLevel} more qualifying referral{data.referralsToNextLevel === 1 ? "" : "s"} to reach {data.nextLevelLabel}
          </p>
        )}

        <button
          onClick={handleCopy}
          className="flex items-center justify-center gap-2 bg-white/15 backdrop-blur w-full py-2.5 rounded-xl text-sm font-medium"
        >
          <CopyIcon /> {copied ? "Link Copied!" : "Copy Referral Link"}
        </button>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-4">
        <p className="text-xs text-slate-400">Total Referral Earnings</p>
        <p className="text-2xl font-bold text-green-600 mt-0.5">
          ${isLoading ? "..." : (data?.totalReferralEarnings ?? 0).toFixed(2)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
          <p className="text-2xl font-bold text-slate-900">
            {isLoading ? "..." : data?.directReferralCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">Direct Referrals</p>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
          <p className="text-2xl font-bold text-slate-900">
            {isLoading ? "..." : data?.totalTeamSize}
          </p>
          <p className="text-xs text-slate-400 mt-1">Total Team</p>
        </div>
      </div>

      <p className="text-slate-400 text-xs mb-4">
        Share your code with friends. When they make their first deposit, you both earn a 5% bonus
        on that deposit. Only referrals who have deposited count toward your team and level.
      </p>

      <h2 className="font-semibold text-slate-800 mb-2">Your Direct Referrals</h2>

      {isLoading && <p className="text-slate-400 text-sm">Loading...</p>}
      {!isLoading && data?.directReferrals.length === 0 && (
        <p className="text-slate-400 text-sm">No qualifying referrals yet</p>
      )}

      {data?.directReferrals.map((ref) => (
        <div
          key={ref._id}
          className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 mb-2 flex justify-between items-center"
        >
          <div>
            <p className="text-sm font-medium text-slate-800">{ref.fullName}</p>
            <p className="text-xs text-slate-400">
              Joined {new Date(ref.createdAt).toLocaleDateString()}
            </p>
          </div>
          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-green-50 text-green-600 capitalize">
            {ref.kycStatus === "none" ? "Not Verified" : ref.kycStatus}
          </span>
        </div>
      ))}
    </div>
  );
}