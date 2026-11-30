"use client";

import Logo from "@/components/Logo";

/** Blue header with the logo, then a white sheet for the form */
export default function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-full flex flex-col bg-white">
      <div className="bg-gradient-to-br from-primary to-primary-soft text-white px-6 pt-[calc(env(safe-area-inset-top)+48px)] pb-12 text-center">
        <Logo size={60} className="mx-auto mb-3 shadow-[0_8px_24px_rgba(0,0,0,0.12)]" />
        <p className="text-[11px] font-semibold tracking-[0.18em] text-white/75 mb-1">ORVION EXCHANGE</p>
        <h1 className="text-[22px] font-semibold">{title}</h1>
        {subtitle && <p className="text-[13px] text-white/80 mt-1">{subtitle}</p>}
      </div>
      <div className="relative -mt-4 flex-1 bg-white rounded-t-[20px] px-6 pt-7 pb-10">{children}</div>
    </div>
  );
}
