"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { apiErrorMessage } from "@/lib/apiError";
import { isPushSupported, isSubscribedOnThisDevice, subscribeToPush, unsubscribeFromPush } from "@/lib/push";
import { useAuthStore } from "@/store/authStore";
import Avatar from "@/components/Avatar";
import AvatarPicker from "@/components/AvatarPicker";
import { Header, Sheet, Icon, MenuGroup, MenuItem, Switch, ConfirmDialog, Skeleton, toast } from "@/components/ui";

interface Me {
  fullName: string;
  username: string;
  avatarKey?: string;
}

interface KycStatus {
  basicVerificationStatus: string;
  advanceVerificationStatus: string;
}

/** Push notifications switch for this device */
function PushRow() {
  const [state, setState] = useState<{ checking: boolean; supported: boolean; enabled: boolean }>({
    checking: true,
    supported: false,
    enabled: false,
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      const ok = isPushSupported();
      const subscribed = ok ? await isSubscribedOnThisDevice().catch(() => false) : false;
      if (!cancelled) setState({ checking: false, supported: ok, enabled: subscribed });
    };
    check();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = async () => {
    setLoading(true);
    try {
      if (state.enabled) {
        await unsubscribeFromPush();
        setState((s) => ({ ...s, enabled: false }));
        toast.info("Push notifications turned off");
      } else {
        await subscribeToPush();
        setState((s) => ({ ...s, enabled: true }));
        toast.success("Push notifications turned on");
      }
    } catch (err) {
      toast.error(apiErrorMessage(err, err instanceof Error ? err.message : "Something went wrong"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <MenuItem
      icon="bell"
      iconClass="bg-warning-tint text-warning-ink"
      label="Push notifications"
      sub={
        state.checking
          ? undefined
          : !state.supported
            ? "On iPhone, add the app to your Home Screen first"
            : state.enabled
              ? "On for this device"
              : "Get alerts even when the app is closed"
      }
      right={
        state.supported ? <Switch checked={state.enabled} onChange={toggle} disabled={loading} label="Push notifications" /> : <span />
      }
    />
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const logout = useAuthStore((s) => s.logout);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const { data: me } = useQuery<Me>({
    queryKey: ["me"],
    queryFn: async () => (await apiClient.get("/auth/me")).data,
  });

  const { data: referral } = useQuery<{ levelLabel: string }>({
    queryKey: ["referralInfo"],
    queryFn: async () => (await apiClient.get("/referral/me")).data,
  });

  const { data: kyc } = useQuery<KycStatus>({
    queryKey: ["kycStatus"],
    queryFn: async () => (await apiClient.get("/kyc/status")).data,
  });

  const verified = kyc?.basicVerificationStatus === "approved" && kyc?.advanceVerificationStatus === "approved";
  const inReview = kyc?.advanceVerificationStatus === "pending";

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await unsubscribeFromPush().catch(() => {});
      await apiClient.post("/auth/logout");
    } finally {
      logout();
      router.replace("/login");
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-white">
      <Header title="Profile">
        <div className="flex items-center gap-4 mt-2 mb-1">
          <button
            type="button"
            onClick={() => setShowAvatarPicker(true)}
            className="relative rounded-full p-[3px] bg-gradient-to-br from-[#FFD666] via-white to-[#8EC5FF]"
            aria-label="Change avatar"
          >
            <span className="block rounded-full bg-white p-[2px]">
              <Avatar avatarKey={me?.avatarKey} size={60} fallbackLetter={me?.fullName?.[0] || "U"} />
            </span>
            <span className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-white text-primary flex items-center justify-center shadow">
              <Icon name="camera" size={14} />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            {me ? (
              <p className="text-[18px] font-semibold truncate">{me.fullName}</p>
            ) : (
              <Skeleton className="h-6 w-32 bg-white/25" />
            )}
            <p className="text-[13px] text-white/80 truncate">{me?.username ? `@${me.username}` : ""}</p>
            <div className="flex items-center gap-2 mt-1.5">
              {referral?.levelLabel && (
                <span className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-black/15 text-[#FFD666] text-[12px] font-semibold">
                  <Icon name="star" size={13} filled /> {referral.levelLabel}
                </span>
              )}
              {kyc &&
                (verified ? (
                  <span className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-white text-success text-[12px] font-semibold">
                    <Icon name="check-circle" size={14} /> Verified
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => router.push("/profile/kyc")}
                    className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-white text-primary text-[12px] font-semibold"
                  >
                    {inReview ? "In review" : "Verify now"}
                    <Icon name="chevron-right" size={13} />
                  </button>
                ))}
            </div>
          </div>
        </div>
      </Header>

      <Sheet>
        <MenuGroup className="mb-4">
          <MenuItem icon="shield" label="Security center" onClick={() => router.push("/profile/security")} />
          <MenuItem
            icon="id-card"
            iconClass="bg-success-tint text-success"
            label="Identity verification"
            value={kyc ? (verified ? "Verified" : inReview ? "In review" : "Not verified") : undefined}
            onClick={() => router.push("/profile/kyc")}
          />
          <MenuItem
            icon="gift"
            iconClass="bg-danger-tint text-danger"
            label="Invite friends"
            onClick={() => router.push("/profile/referrals")}
          />
        </MenuGroup>

        <MenuGroup className="mb-4">
          <PushRow />
          <MenuItem
            icon="records"
            iconClass="bg-card text-ink-2"
            label="Notifications"
            onClick={() => router.push("/notifications")}
          />
          <MenuItem
            icon="support"
            iconClass="bg-primary-tint text-primary"
            label="Customer support"
            onClick={() => router.push("/profile/support")}
          />
        </MenuGroup>

        <MenuGroup>
          <MenuItem icon="logout" label="Log out" danger chevron={false} onClick={() => setConfirmLogout(true)} />
        </MenuGroup>
      </Sheet>

      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={handleLogout}
        loading={loggingOut}
        icon="logout"
        tone="danger"
        title="Log out?"
        message="You will need to log in again to use your account."
        confirmLabel="Log out"
      />

      {showAvatarPicker && (
        <AvatarPicker
          currentKey={me?.avatarKey}
          fallbackLetter={me?.fullName?.[0]}
          onClose={() => setShowAvatarPicker(false)}
        />
      )}
    </div>
  );
}
