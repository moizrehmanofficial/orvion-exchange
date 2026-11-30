"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/apiClient";
import { useAuthStore } from "@/store/authStore";
import Logo from "@/components/Logo";

// Login/Register/Forgot password are only for users who are not logged in.
// If a valid session is found from the cookie, send them straight into the app.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const setUser = useAuthStore((s) => s.setUser);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const checkSession = async () => {
      try {
        const res = await apiClient.post("/auth/refresh");
        if (cancelled) return;
        setAccessToken(res.data.accessToken);
        setUser(res.data.user);
        const role = res.data.user.role;
        const isAdmin = role === "main_admin" || role === "sub_admin";
        // router.replace can hang in dev while the route compiles; a hard navigation always works
        window.location.replace(isAdmin ? "/admin/dashboard" : "/home");
      } catch {
        if (!cancelled) setChecking(false);
      }
    };

    checkSession();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-600 to-blue-500 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Logo size={64} />
          <p className="text-white/80 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}