import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Providers from "./providers";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Orvion Exchange",
  description: "Orvion Exchange — Copy Trading Platform",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Orvion Exchange",
  },
};

export const viewport: Viewport = {
  themeColor: "#2563eb",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans antialiased`} suppressHydrationWarning>
        <ServiceWorkerRegister />
        <div className="h-dvh w-full flex justify-center bg-slate-300 overflow-hidden">
          <div className="w-full max-w-[430px] h-full bg-slate-50 shadow-2xl relative overflow-y-auto">
            <Providers>{children}</Providers>
          </div>
        </div>
      </body>
    </html>
  );
}