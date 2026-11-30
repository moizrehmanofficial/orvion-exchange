"use client";

import { usePathname } from "next/navigation";

// Admin uses the full width, the rest of the app sits in a 430px mobile frame
export default function AppFrame({ children }: { children: React.ReactNode }) {
  const isAdmin = usePathname().startsWith("/admin");

  if (isAdmin) {
    return <div className="h-dvh w-full overflow-y-auto">{children}</div>;
  }

  return (
    <div className="h-dvh w-full flex justify-center bg-slate-300 overflow-hidden">
      <div className="w-full max-w-[430px] h-full bg-slate-50 shadow-2xl relative overflow-y-auto">{children}</div>
    </div>
  );
}