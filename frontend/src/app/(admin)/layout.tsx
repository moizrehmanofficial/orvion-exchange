"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useAuthStore } from "@/store/authStore";
import { useHalo } from "@/store/haloStore";
import { apiClient } from "@/lib/apiClient";
import { connectSocket, disconnectSocket } from "@/lib/socket";
import { unsubscribeFromPush } from "@/lib/push";
import Logo from "@/components/Logo";
import HaloRoot from "@/components/halo/HaloRoot";
import Island, { islandToast } from "@/components/halo/Island";
import HIcon from "@/components/halo/HIcon";
import "@/components/halo/halo-shell.css";

interface NavItem {
  href: string;
  label: string;
  icon: string;
}

const BASE_NAV: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "dash" },
  { href: "/admin/users", label: "Users", icon: "users" },
  { href: "/admin/withdrawals", label: "Withdrawals", icon: "up" },
  { href: "/admin/kyc", label: "Verification", icon: "shield" },
  { href: "/admin/signals", label: "Signals", icon: "signal" },
  { href: "/admin/levels", label: "Levels", icon: "badge" },
  { href: "/admin/avatars", label: "Avatars", icon: "image" },
];

const MAIN_NAV: NavItem[] = [
  { href: "/admin/deposits", label: "Deposits", icon: "down" },
  { href: "/admin/revenue", label: "Revenue", icon: "revenue" },
  { href: "/admin/referral-tree", label: "Team tree", icon: "tree" },
  { href: "/admin/salary", label: "Salary", icon: "coin" },
  { href: "/admin/broadcast", label: "Broadcast", icon: "bell" },
  { href: "/admin/banners", label: "Banners", icon: "image" },
  { href: "/admin/logs", label: "Logs", icon: "logs" },
  { href: "/admin/admins", label: "Admins", icon: "crown" },
];

const SETTINGS_NAV: NavItem = { href: "/admin/settings", label: "Settings", icon: "settings" };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const setUser = useAuthStore((s) => s.setUser);
  const logout = useAuthStore((s) => s.logout);
  const mode = useHalo((s) => s.mode);
  const setHalo = useHalo((s) => s.set);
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

    socket.on("notification:new", (n?: { title?: string; message?: string }) => {
      queryClient.invalidateQueries({ queryKey: ["adminPendingWithdrawals"] });
      queryClient.invalidateQueries({ queryKey: ["adminPendingKyc"] });
      queryClient.invalidateQueries({ queryKey: ["adminUnderpaid"] });
      queryClient.invalidateQueries({ queryKey: ["adminUnreadCount"] });
      queryClient.invalidateQueries({ queryKey: ["adminDashStats"] });
      // Show the new alert in the island
      islandToast({ text: n?.title ? `${n.title}${n.message ? " · " + n.message : ""}` : "New notification", ms: 4500 });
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

  const isMainAdmin = user?.role === "main_admin";
  const nav = [...BASE_NAV, ...(isMainAdmin ? MAIN_NAV : []), SETTINGS_NAV];
  const isDash = pathname === "/admin/dashboard";

  // In Auto mode, follow what is currently on screen (Light from 6 AM to 6 PM)
  const isLightNow = () => {
    if (mode !== "auto") return mode === "light";
    const h = new Date().getHours();
    return h >= 6 && h < 18;
  };

  return (
    <HaloRoot>
      <Island />

      {!checked ? (
        <div className="flex items-center justify-center" style={{ height: "100dvh", color: "var(--muted)", fontSize: 14 }}>
          Loading...
        </div>
      ) : (
        <>
          <aside className="h-rail glass" aria-label="Admin navigation">
            <div className="h-logo">
              <Logo size={38} />
            </div>
            <nav className="h-nav">
              {nav.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.label}
                    aria-label={item.label}
                    className={`h-btn${active ? " on" : ""}`}
                  >
                    <HIcon name={item.icon} />
                  </Link>
                );
              })}
            </nav>
          </aside>

          <div className="h-mlogo">
            <Logo size={34} />
          </div>

          <div className="h-top glass">
            <button className="h-icon" title="Search users" aria-label="Search users" onClick={() => router.push("/admin/users")}>
              <HIcon name="search" size={16} />
            </button>
            <button
              className="h-icon"
              title="Switch light or dark"
              aria-label="Switch light or dark"
              onClick={() => setHalo({ mode: isLightNow() ? "dark" : "light" })}
            >
              <HIcon name={isLightNow() ? "moon" : "sun"} size={16} />
            </button>
            <button className="h-icon" title="Notifications" aria-label="Notifications" onClick={() => router.push("/admin/notifications")}>
              <HIcon name="bell" size={17} />
              {(unread?.count || 0) > 0 && <span className="h-dot" />}
            </button>
            <button className="h-icon" title="Log out" aria-label="Log out" onClick={handleLogout} style={{ color: "var(--red)" }}>
              <HIcon name="logout" size={16} />
            </button>
          </div>

          <main className="h-main">
            <div className={isDash ? "h-wide" : "h-narrow"}>{children}</div>
          </main>
        </>
      )}
    </HaloRoot>
  );
}