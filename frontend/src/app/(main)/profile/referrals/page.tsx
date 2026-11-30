"use client";

import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { QRCodeCanvas } from "qrcode.react";
import { apiClient } from "@/lib/apiClient";
import { fmtAmount, fmtDate } from "@/lib/format";
import { Page, Icon, Button, Skeleton, SectionTitle, StatusPill, ListState, toast } from "@/components/ui";

interface DirectReferral {
  _id: string;
  fullName: string;
  username: string;
  basicVerificationStatus?: string;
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

/** "Ali Raza" -> "Ali R." */
const shortName = (name: string) => {
  const [first, ...rest] = name.trim().split(/\s+/);
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
};

export default function InviteFriendsPage() {
  const qrWrap = useRef<HTMLDivElement>(null);

  const { data, isLoading, isError, refetch } = useQuery<ReferralInfo>({
    queryKey: ["referralInfo"],
    queryFn: async () => (await apiClient.get("/referral/me")).data,
  });

  const referralLink =
    data?.referralCode && typeof window !== "undefined" ? `${window.location.origin}/register?ref=${data.referralCode}` : "";

  const copy = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(message);
    } catch {
      toast.error("Could not copy");
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Join me on Orvion Exchange", text: `Use my code ${data?.referralCode}`, url: referralLink });
      } catch {
        // The user closed the share sheet
      }
    } else {
      copy(referralLink, "Invite link copied");
    }
  };

  const saveQr = () => {
    const canvas = qrWrap.current?.querySelector("canvas");
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `orvion-invite-${data?.referralCode}.png`;
    a.click();
  };

  return (
    <Page title="Invite friends" backHref="/profile">
      <div className="rounded-card bg-gradient-to-br from-primary to-primary-soft text-white p-5 mb-4">
        <div className="flex items-start justify-between">
          <p className="text-[13px] text-white/85">Your referral code</p>
          {data?.levelLabel && (
            <span className="h-6 px-2.5 rounded-full bg-white/20 text-[12px] font-semibold flex items-center">{data.levelLabel}</span>
          )}
        </div>
        <div className="flex items-center gap-3 mt-1">
          {isLoading ? (
            <Skeleton className="h-9 w-40 bg-white/25" />
          ) : (
            <p className="text-[30px] leading-9 font-bold tracking-[0.12em]">{data?.referralCode}</p>
          )}
          {data?.referralCode && (
            <button
              type="button"
              onClick={() => copy(data.referralCode, "Referral code copied")}
              aria-label="Copy referral code"
              className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center"
            >
              <Icon name="copy" size={18} />
            </button>
          )}
        </div>
        {data?.nextLevelLabel && (
          <p className="text-[12px] text-white/80 mt-2">
            {data.referralsToNextLevel} more qualifying referral{data.referralsToNextLevel === 1 ? "" : "s"} to reach {data.nextLevelLabel}
          </p>
        )}

        <div className="mt-4 bg-white/15 rounded-field flex items-center gap-2 pl-3 pr-1 h-11">
          <span className="flex-1 truncate text-[13px] text-white/90">{referralLink || "..."}</span>
          <button
            type="button"
            onClick={() => copy(referralLink, "Invite link copied")}
            disabled={!referralLink}
            className="h-9 px-3 rounded-field bg-white text-primary text-[13px] font-semibold"
          >
            Copy
          </button>
        </div>
      </div>

      <div className="flex items-center gap-4 bg-card rounded-card p-4 mb-4">
        <div ref={qrWrap} className="p-2 bg-white rounded-field shrink-0">
          {referralLink ? <QRCodeCanvas value={referralLink} size={96} marginSize={1} /> : <Skeleton className="w-24 h-24" />}
        </div>
        <div className="flex-1 space-y-2">
          <Button size="md" onClick={share} disabled={!referralLink}>
            <Icon name="share" size={17} /> Share link
          </Button>
          <Button size="md" variant="outline" onClick={saveQr} disabled={!referralLink}>
            <Icon name="download" size={17} /> Save image
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-4">
        {[
          { label: "Direct invites", value: data?.directReferralCount },
          { label: "Team size", value: data?.totalTeamSize },
          { label: "Total rewards", value: data ? `${fmtAmount(data.totalReferralEarnings ?? 0)}` : undefined, unit: "USDT" },
        ].map((s) => (
          <div key={s.label} className="bg-card rounded-card px-3 py-3">
            {isLoading ? (
              <Skeleton className="h-6 w-12" />
            ) : (
              <p className="num text-[18px] font-bold text-ink leading-6">{s.value ?? 0}</p>
            )}
            <p className="text-[11px] text-ink-2 mt-0.5">
              {s.label}
              {s.unit ? ` (${s.unit})` : ""}
            </p>
          </div>
        ))}
      </div>

      <div className="bg-primary-tint text-primary rounded-card p-3.5 mb-6 text-[12px] leading-[18px]">
        When a friend you invite makes their first deposit, you both get a <b>5% bonus</b> on that deposit. Only
        friends who have deposited count toward your team and level.
      </div>

      <SectionTitle>Your invites</SectionTitle>

      <ListState
        isLoading={isLoading}
        isError={isError && !data}
        onRetry={() => refetch()}
        isEmpty={(data?.directReferrals || []).length === 0}
        empty={{ title: "No qualifying invites yet", description: "Friends appear here after their first deposit." }}
      >
        <div className="bg-card rounded-card divide-y divide-line">
          {data?.directReferrals.map((ref) => {
            const verified = ref.basicVerificationStatus === "approved";
            return (
              <div key={ref._id} className="flex items-center justify-between px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-ink truncate">{shortName(ref.fullName)}</p>
                  <p className="text-[12px] text-ink-2">Joined {fmtDate(ref.createdAt)}</p>
                </div>
                <StatusPill tone={verified ? "success" : "neutral"}>{verified ? "Verified" : "Unverified"}</StatusPill>
              </div>
            );
          })}
        </div>
      </ListState>
    </Page>
  );
}
