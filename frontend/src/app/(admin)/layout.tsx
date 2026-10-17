"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/store/authStore";
import { apiClient } from "@/lib/apiClient";
import { connectSocket, disconnectSocket } from "@/lib/socket";
import { unsubscribeFromPush } from "@/lib/push";
import {
  DashboardIcon,
  UsersIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ShieldIcon,
  SignalIcon,
  LogoutIcon,
  BellIcon,
  CoinIcon,
  CrownIcon,
  ImageIcon,
  BadgeIcon,
} from "@/components/icons";
import Link from "next/link";
import Logo from "@/components/Logo";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const setUser = useAuthStore((s) => s.setUser);
  const logout = useAuthStore((s) => s.logout);
  const [checked, setChecked] = useState(false);

  const { data: unread } = useQuery<{ count: number }>({
    queryKey: ["adminUnreadCount"],
    queryFn: async () => (await apiClient.get("/notification/unread-count")).data,
    enabled: checked,
    refetchInterval: 15000,
  });

  useEffect(() => {
    const bootstrap = async () => {
      if (accessToken && user) {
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
    if (checked && user && user.role !== "main_admin" && user.role !== "sub_admin") {
      router.replace("/home");
    }
  }, [checked, user, router]);

  useEffect(() => {
    if (!checked || !accessToken) return;

    const socket = connectSocket(accessToken);

    socket.on("notification:new", () => {
      queryClient.invalidateQueries({ queryKey: ["adminPendingWithdrawals"] });
      queryClient.invalidateQueries({ queryKey: ["adminPendingKyc"] });
      queryClient.invalidateQueries({ queryKey: ["adminUnderpaid"] });
      queryClient.invalidateQueries({ queryKey: ["adminUnreadCount"] });
    });

    return () => {
      disconnectSocket();
    };
  }, [checked, accessToken, queryClient]);

  const handleLogout = async () => {
    try {
      await unsubscribeFromPush().catch(() => {});
      await apiClient.post("/auth/logout");
    } finally {
      logout();
      router.replace("/login");
    }
  };

  if (!checked) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-slate-400 text-sm">Loading...</p>
      </div>
    );
  }

  const isMainAdmin = user?.role === "main_admin";

  const baseNavItems = [
    { href: "/admin/dashboard", label: "Home", icon: DashboardIcon },
    { href: "/admin/users", label: "Users", icon: UsersIcon },
    { href: "/admin/withdrawals", label: "Withdrawals", icon: ArrowUpIcon },
    { href: "/admin/kyc", label: "KYC", icon: ShieldIcon },
    { href: "/admin/signals", label: "Signals", icon: SignalIcon },
    { href: "/admin/levels", label: "Levels", icon: BadgeIcon },
    { href: "/admin/avatars", label: "Avatars", icon: ImageIcon },
  ];

  const mainAdminOnlyItems = [
    { href: "/admin/deposits", label: "Deposits", icon: ArrowDownIcon },
    { href: "/admin/referral-tree", label: "Tree", icon: UsersIcon },
    { href: "/admin/salary", label: "Salary", icon: CoinIcon },
    { href: "/admin/broadcast", label: "Broadcast", icon: BellIcon },
    { href: "/admin/banners", label: "Banners", icon: ImageIcon },
    { href: "/admin/logs", label: "Logs", icon: ShieldIcon },
    { href: "/admin/admins", label: "Admins", icon: CrownIcon },
  ];

  const navItems = isMainAdmin ? [...baseNavItems, ...mainAdminOnlyItems] : baseNavItems;

  return (
    <div className="pb-20">
      <div className="flex justify-between items-center px-4 pt-4 pb-2">
        <div className="flex items-center gap-3">
          <Logo size={36} />
          <div>
            <p className="text-slate-400 text-xs">{isMainAdmin ? "Main Admin Panel" : "Manager Panel"}</p>
            <p className="font-semibold text-slate-900 text-sm">{user?.fullName}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/admin/notifications")} className="relative text-slate-500">
            <BellIcon />
            {(unread?.count || 0) > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white" />
            )}
          </button>
          <button onClick={handleLogout} className="text-red-500">
            <LogoutIcon />
          </button>
        </div>
      </div>

      <main>{children}</main>

      <div className="fixed bottom-0 w-full max-w-[430px] bg-white border-t border-slate-100 shadow-[0_-2px_10px_rgba(0,0,0,0.04)]">
        <nav
          className={`no-scrollbar flex overflow-x-auto py-2.5 ${
            isMainAdmin ? "justify-start" : "justify-around"
          }`}
        >
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className="flex flex-col items-center gap-1.5 py-1.5 px-4 shrink-0"
              >
                <div className="w-6 h-6">
                  <Icon active={active} />
                </div>
                <span
                  className={`whitespace-nowrap text-xs ${
                    active ? "text-blue-600 font-medium" : "text-slate-400"
                  }`}
                >
                  {label}
                </span>
              </Link>
            );
          })}
        </nav>
        {isMainAdmin && (
          <div className="text-center pb-1">
            <span className="text-[9px] text-slate-300">← swipe for more →</span>
          </div>
        )}
      </div>
    </div>
  );
}