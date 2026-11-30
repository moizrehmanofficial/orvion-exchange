"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import PushToggle from "@/components/PushToggle";
import Avatar from "@/components/Avatar";
import AvatarPicker from "@/components/AvatarPicker";
import { unsubscribeFromPush } from "@/lib/push";
import { useAuthStore } from "@/store/authStore";
import {
  ShieldIcon,
  UsersIcon,
  LogoutIcon,
  ChevronRightIcon,
  LockIcon,
  AddressIcon,
  KeyIcon,
  IdCardIcon,
} from "@/components/icons";
import { useState } from "react";

interface Me {
  fullName: string;
  username: string;
  avatarKey?: string;
}

interface ReferralInfo {
  levelLabel: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const logout = useAuthStore((s) => s.logout);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);

  const { data: me } = useQuery<Me>({
    queryKey: ["me"],
    queryFn: async () => (await apiClient.get("/auth/me")).data,
  });

  const { data: referral } = useQuery<ReferralInfo>({
    queryKey: ["referralInfo"],
    queryFn: async () => (await apiClient.get("/referral/me")).data,
  });

  const handleLogout = async () => {
    try {
      await unsubscribeFromPush().catch(() => {});
      await apiClient.post("/auth/logout");
    } finally {
      logout();
      router.replace("/login");
    }
  };

  const menuItems = [
    { icon: LockIcon, label: "Password", sub: "Change your login password", href: "/profile/security/password" },
    { icon: ShieldIcon, label: "Two-Factor Authentication", sub: "Secure your account with 2FA", href: "/profile/security/2fa" },
    { icon: AddressIcon, label: "Withdrawal Addresses", sub: "Manage your bound wallet addresses", href: "/profile/security/addresses" },
    { icon: KeyIcon, label: "Funding Password", sub: "Required for withdrawals", href: "/profile/security/funding-password" },
    { icon: IdCardIcon, label: "Identity Verification", sub: "Basic and Advance verification", href: "/profile/kyc" },
    { icon: UsersIcon, label: "Referrals", sub: "Your referral code and team", href: "/profile/referrals" },
    { icon: ShieldIcon, label: "Support", sub: "Get help with your account", href: "/profile/support" },
  ];

  return (
    <div className="p-4">
      <h1 className="text-lg font-semibold mb-4">Profile</h1>

      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 mb-4">
        <div className="flex justify-between items-start mb-3">
          <button
            type="button"
            onClick={() => setShowAvatarPicker(true)}
            className="relative"
            aria-label="Change avatar"
          >
            <Avatar avatarKey={me?.avatarKey} size={48} fallbackLetter={me?.fullName?.[0] || "U"} />
            <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-blue-600 text-white rounded-full flex items-center justify-center text-[10px] leading-none">
              +
            </span>
          </button>
          {referral?.levelLabel && (
            <span className="bg-blue-50 text-blue-600 text-xs font-semibold px-3 py-1.5 rounded-full">
              {referral.levelLabel}
            </span>
          )}
        </div>
        <p className="font-semibold text-slate-900">{me?.fullName || "..."}</p>
        <p className="text-slate-400 text-sm">{me?.username ? `@${me.username}` : ""}</p>
      </div>

      <PushToggle />

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden mb-4">
        {menuItems.map(({ icon: Icon, label, sub, href }, i) => (
          <button
            key={href}
            onClick={() => router.push(href)}
            className={`w-full flex items-center gap-3 p-4 text-left ${
              i !== menuItems.length - 1 ? "border-b border-slate-100" : ""
            }`}
          >
            <div className="text-slate-500">
              <Icon />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-slate-800">{label}</p>
              <p className="text-xs text-slate-400">{sub}</p>
            </div>
            <div className="text-slate-300">
              <ChevronRightIcon />
            </div>
          </button>
        ))}
      </div>

      <button
        onClick={handleLogout}
        className="w-full flex items-center justify-center gap-2 bg-white rounded-2xl p-4 shadow-sm border border-slate-100 text-red-500 font-medium text-sm"
      >
        <LogoutIcon /> Log Out
      </button>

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