"use client";

import { useRouter } from "next/navigation";
import Icon from "./Icon";

interface HeaderProps {
  title?: React.ReactNode;
  /** Where to go when there is no browser history to go back to. Omit to hide the back arrow. */
  backHref?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
  /** Extra content inside the blue area, below the title row (summary cards, hero) */
  children?: React.ReactNode;
}

export function HeaderIconButton({
  icon,
  label,
  onClick,
  dot,
}: {
  icon: string;
  label: string;
  onClick: () => void;
  dot?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="relative w-10 h-10 -mr-1 flex items-center justify-center rounded-full text-white active:bg-white/15"
    >
      <Icon name={icon} size={22} />
      {dot && <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-danger ring-2 ring-[#2f86ff]" />}
    </button>
  );
}

/** Blue gradient header: back arrow left, centered white title, optional action right */
export function Header({ title, backHref, left, right, children }: HeaderProps) {
  const router = useRouter();

  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push(backHref || "/home");
  };

  return (
    <header className="bg-gradient-to-br from-primary to-primary-soft text-white px-4 pt-[env(safe-area-inset-top)] pb-8">
      <div
        className={`h-14 items-center ${title === undefined ? "flex justify-between gap-3" : "grid grid-cols-[44px_1fr_44px]"}`}
      >
        <div className="flex items-center min-w-0">
          {left ??
            (backHref !== undefined && (
              <button
                type="button"
                onClick={goBack}
                aria-label="Back"
                className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full active:bg-white/15"
              >
                <Icon name="back" size={24} />
              </button>
            ))}
        </div>
        <h1 className="text-center text-[17px] font-semibold truncate">{title}</h1>
        <div className="flex items-center justify-end">{right}</div>
      </div>
      {children}
    </header>
  );
}

/** White content sheet that overlaps the header by 16px */
export function Sheet({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <main className={`relative -mt-4 flex-1 bg-white rounded-t-[20px] px-4 pt-5 pb-8 ${className}`}>{children}</main>
  );
}

/** Header + sheet in one: the standard page layout */
export function Page({
  children,
  sheetClassName,
  ...header
}: HeaderProps & { children: React.ReactNode; sheetClassName?: string }) {
  return (
    <div className="flex-1 flex flex-col bg-white">
      <Header {...header} />
      <Sheet className={sheetClassName}>{children}</Sheet>
    </div>
  );
}
