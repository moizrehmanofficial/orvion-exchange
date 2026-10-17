"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/store/authStore";
import { apiClient } from "@/lib/apiClient";
import { connectSocket, disconnectSocket } from "@/lib/socket";
import { HomeIcon, MarketIcon, TradeIcon, AssetsIcon, ProfileIcon } from "@/components/icons";
import FirstDepositAlert from "@/components/FirstDepositAlert";
import Link from "next/link";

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

  const navItems = [
    { href: "/home", label: "Home", icon: HomeIcon },
    { href: "/market", label: "Quotes", icon: MarketIcon },
    { href: "/trade", label: "Trade", icon: TradeIcon },
    { href: "/assets", label: "Assets", icon: AssetsIcon },
    { href: "/profile", label: "Profile", icon: ProfileIcon },
  ];

  if (!checked) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-slate-400 text-sm">Loading...</p>
      </div>
    );
  }

  return (
    <div className="pb-20">
      <main>{children}</main>

      <nav className="fixed bottom-0 w-full max-w-[430px] bg-white border-t border-slate-100 flex justify-around py-2.5 shadow-[0_-2px_10px_rgba(0,0,0,0.04)]">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link key={href} href={href} className="flex flex-col items-center gap-1 px-4 py-1">
              <Icon active={active} />
              <span className={`text-xs ${active ? "text-blue-600 font-medium" : "text-slate-400"}`}>
                {label}
              </span>
            </Link>
          );
        })}
      </nav>

      {me && !me.hasDeposited && !dismissedAlert && (
        <FirstDepositAlert onDismiss={() => setDismissedAlert(true)} />
      )}
    </div>
  );
}