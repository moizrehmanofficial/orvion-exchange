"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import { Page, MenuGroup, MenuItem, StatusPill, Notice } from "@/components/ui";

export default function SecurityCenterPage() {
  const router = useRouter();

  const { data: me } = useQuery<{ isTwoFAEnabled: boolean }>({
    queryKey: ["me"],
    queryFn: async () => (await apiClient.get("/auth/me")).data,
  });

  const { data: addresses } = useQuery<unknown[]>({
    queryKey: ["withdrawalAddresses"],
    queryFn: async () => (await apiClient.get("/security/withdrawal-address")).data,
  });

  return (
    <Page title="Security center" backHref="/profile">
      <MenuGroup className="mb-4">
        <MenuItem
          icon="lock"
          label="Change login password"
          onClick={() => router.push("/profile/security/password")}
        />
        <MenuItem
          icon="key"
          iconClass="bg-warning-tint text-warning-ink"
          label="Funding password"
          sub="Required for every withdrawal"
          onClick={() => router.push("/profile/security/funding-password")}
        />
        <MenuItem
          icon="authenticator"
          iconClass="bg-success-tint text-success"
          label="Google Authenticator"
          right={
            me ? (
              <span className="flex items-center gap-1">
                <StatusPill tone={me.isTwoFAEnabled ? "success" : "neutral"}>
                  {me.isTwoFAEnabled ? "Bound" : "Not bound"}
                </StatusPill>
              </span>
            ) : undefined
          }
          onClick={() => router.push("/profile/security/2fa")}
        />
        <MenuItem
          icon="address"
          iconClass="bg-card text-ink-2"
          label="Withdrawal address book"
          value={addresses ? `${addresses.length} saved` : undefined}
          onClick={() => router.push("/profile/security/addresses")}
        />
      </MenuGroup>

      <Notice tone="info">
        For your safety, withdrawals pause for 24 hours after a password reset or a funding password change.
      </Notice>
    </Page>
  );
}
