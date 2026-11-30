"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/store/authStore";
import { apiClient } from "@/lib/apiClient";
import { connectSocket, disconnectSocket } from "@/lib/socket";
import FirstDepositAlert from "@/components/FirstDepositAlert";
import Logo from "@/components/Logo";
import { BottomNav, isTabRoute, Spinner } from "@/components/ui";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const setUser = useAuthStore((s) => s.setUser);
  const [checked, setChecked] = useState(false);
  const [dismissedAlert, setDismissedAlert] = useState(false);

  useEffect(() => {
    const bootstrap = async () => {
      if (accessToken) {
        setChecked(true);
        return;
      }
      try {
        const res = await apiClient.post("/auth/refresh");
        setAccessToken(res.data.accessToken);
        setUser(res.data.user);
        setChecked(true);
      } catch (err) {
        console.error("Session restore failed:", err);
        router.push("/login");
      }
    };
    bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!checked || !accessToken) return;

    const socket = connectSocket(accessToken);

    socket.on("wallet:update", (data) => {
      queryClient.setQueryData(["wallet"], data);
    });

    socket.on("notification:new", () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unreadCount"] });
    });

    socket.on("order:completed", () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    });

    socket.on("kyc:update", () => {
      queryClient.invalidateQueries({ queryKey: ["kycStatus"] });
    });

    socket.on("withdrawal:update", () => {
      queryClient.invalidateQueries({ queryKey: ["myWithdrawals"] });
    });

    return () => {
      disconnectSocket();
    };
  }, [checked, accessToken, queryClient]);

  const { data: me } = useQuery<{ hasDeposited: boolean }>({
    queryKey: ["me"],
    queryFn: async () => (await apiClient.get("/auth/me")).data,
    enabled: checked,
  });

  if (!checked) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4 bg-white">
        <Logo size={56} />
        <Spinner className="text-primary" />
      </div>
    );
  }

  const showNav = isTabRoute(pathname);

  return (
    <div className={`min-h-full flex flex-col ${showNav ? "pb-[calc(env(safe-area-inset-bottom)+72px)]" : ""}`}>
      <div className="flex-1 flex flex-col">{children}</div>

      {showNav && <BottomNav />}

      {me && !me.hasDeposited && !dismissedAlert && <FirstDepositAlert onDismiss={() => setDismissedAlert(true)} />}
    </div>
  );
}
