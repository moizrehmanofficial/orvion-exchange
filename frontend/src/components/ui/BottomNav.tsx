"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

export const NAV_ITEMS = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/market", label: "Quotes", icon: "quotes" },
  { href: "/trade", label: "Trade", icon: "trade" },
  { href: "/assets", label: "Assets", icon: "wallet" },
  { href: "/profile", label: "Profile", icon: "user" },
];

/** The bottom nav shows only on the top-level tabs; inner pages have a back arrow instead */
export const isTabRoute = (pathname: string) => NAV_ITEMS.some((i) => i.href === pathname);

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-40 bg-white border-t border-line px-2 pt-1.5 pb-[calc(env(safe-area-inset-bottom)+6px)]"
      aria-label="Main"
    >
      <ul className="grid grid-cols-5 gap-1">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 rounded-card py-1.5 transition-colors ${
                  active ? "bg-primary-tint text-primary" : "text-ink-2"
                }`}
              >
                <Icon name={item.icon} size={22} strokeWidth={active ? 2 : 1.8} />
                <span className={`text-[11px] ${active ? "font-semibold" : "font-medium"}`}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
