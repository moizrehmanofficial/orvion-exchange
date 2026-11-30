"use client";

import { usePathname } from "next/navigation";
import { Toaster } from "@/components/ui";

// Admin uses the full width; the user app sits in a centered 480px mobile frame
export default function AppFrame({ children }: { children: React.ReactNode }) {
  const isAdmin = usePathname().startsWith("/admin");

  if (isAdmin) {
    return <div className="h-dvh w-full overflow-y-auto">{children}</div>;
  }

  return (
    <div className="h-dvh w-full flex justify-center bg-[#e6eaf0] overflow-hidden">
      <div className="ox w-full max-w-[480px] h-full bg-page relative overflow-y-auto overflow-x-hidden sm:shadow-[0_0_40px_rgba(16,24,40,0.12)]">
        {children}
      </div>
      <Toaster />
    </div>
  );
}
