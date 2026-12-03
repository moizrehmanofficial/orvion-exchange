"use client";

import Icon from "./Icon";
import Button from "./Button";

export function Card({
  children,
  className = "",
  onClick,
  as = "div",
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  as?: "div" | "button";
}) {
  const cls = `bg-card rounded-card p-4 ${onClick ? "text-left w-full active:brightness-[0.98]" : ""} ${className}`;
  if (as === "button" || onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {children}
      </button>
    );
  }
  return <div className={cls}>{children}</div>;
}

/** Section heading with a short blue underline */
export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between mb-3">
      <h2 className="text-base font-semibold text-ink relative pb-1.5">
        {children}
        <span className="absolute left-0 bottom-0 w-5 h-[3px] rounded-full bg-primary" />
      </h2>
      {right}
    </div>
  );
}

export interface TabDef {
  key: string;
  label: React.ReactNode;
  count?: number;
}

/** Underline tabs, horizontally scrollable */
export function Tabs({
  tabs,
  active,
  onChange,
  className = "",
}: {
  tabs: TabDef[];
  active: string;
  onChange: (k: string) => void;
  className?: string;
}) {
  return (
    <div className={`flex gap-5 overflow-x-auto border-b border-line ${className}`} role="tablist">
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.key)}
            className={`relative shrink-0 pb-2.5 pt-1 text-[15px] flex items-center gap-1.5 ${
              on ? "text-ink font-semibold" : "text-ink-2 font-medium"
            }`}
          >
            {t.label}
            {!!t.count && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-[10px] font-semibold inline-flex items-center justify-center num">
                {t.count}
              </span>
            )}
            {on && <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-6 h-[3px] rounded-full bg-primary" />}
          </button>
        );
      })}
    </div>
  );
}

/** Pill segmented control */
export function SegmentedTabs({
  tabs,
  active,
  onChange,
  className = "",
}: {
  tabs: TabDef[];
  active: string;
  onChange: (k: string) => void;
  className?: string;
}) {
  return (
    <div className={`flex bg-card rounded-full p-1 ${className}`} role="tablist">
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.key)}
            className={`flex-1 h-8 rounded-full text-[13px] transition-colors ${
              on ? "bg-white text-primary font-semibold shadow-[0_1px_3px_rgba(16,24,40,0.1)]" : "text-ink-2 font-medium"
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/** Small pill buttons used as filters */
export function FilterPills({
  options,
  active,
  onChange,
}: {
  options: { key: string; label: string }[];
  active: string;
  onChange: (k: string) => void;
}) {
  return (
    <div className="flex gap-2 overflow-x-auto">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          onClick={() => onChange(o.key)}
          className={`shrink-0 h-7 px-3 rounded-full text-[12px] font-medium ${
            active === o.key ? "bg-primary-tint text-primary" : "bg-card text-ink-2"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-[#e9ecf1] rounded-field ${className}`} aria-hidden />;
}

/** A few card-shaped skeleton rows */
export function ListSkeleton({ rows = 3, height = "h-24" }: { rows?: number; height?: string }) {
  return (
    <div className="space-y-3" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className={`${height} rounded-card`} />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center py-12 px-6">
      <svg width="96" height="80" viewBox="0 0 96 80" fill="none" aria-hidden>
        <ellipse cx="48" cy="72" rx="32" ry="5" fill="#EEF1F5" />
        <rect x="22" y="14" width="52" height="50" rx="8" fill="#F2F4F7" stroke="#D9DEE6" strokeWidth="2" />
        <path d="M22 34h16l4 6h12l4-6h16" stroke="#D9DEE6" strokeWidth="2" strokeLinejoin="round" />
        <rect x="34" y="22" width="28" height="4" rx="2" fill="#D9DEE6" />
        <circle cx="74" cy="16" r="8" fill="#E8F1FF" />
        <path d="M71 16h6M74 13v6" stroke="#1677FF" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <p className="text-[15px] font-semibold text-ink mt-3">{title}</p>
      {description && <p className="text-[13px] text-ink-2 mt-1 max-w-[260px]">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = "Couldn't load this right now", onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-6">
      <div className="w-12 h-12 rounded-full bg-danger-tint text-danger flex items-center justify-center">
        <Icon name="alert-circle" size={24} />
      </div>
      <p className="text-[14px] font-medium text-ink mt-3">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="md" block={false} className="mt-4" onClick={onRetry}>
          <Icon name="refresh" size={16} /> Try again
        </Button>
      )}
    </div>
  );
}

/**
 * Picks loading, error, empty or content for a list.
 * Keeps every list in the app consistent.
 */
export function ListState({
  isLoading,
  isError,
  isEmpty,
  onRetry,
  empty,
  skeleton,
  children,
}: {
  isLoading: boolean;
  isError?: boolean;
  isEmpty: boolean;
  onRetry?: () => void;
  empty: { title: string; description?: string; action?: React.ReactNode };
  skeleton?: React.ReactNode;
  children: React.ReactNode;
}) {
  if (isLoading) return <>{skeleton ?? <ListSkeleton />}</>;
  if (isError) return <ErrorState onRetry={onRetry} />;
  if (isEmpty) return <EmptyState {...empty} />;
  return <>{children}</>;
}

const PILL_TONES = {
  success: "bg-success-tint text-success",
  danger: "bg-danger-tint text-danger",
  warning: "bg-warning-tint text-warning-ink",
  info: "bg-primary-tint text-primary",
  neutral: "bg-card text-ink-2",
};

export type PillTone = keyof typeof PILL_TONES;

export function StatusPill({ tone, children, icon }: { tone: PillTone; children: React.ReactNode; icon?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 h-6 px-2.5 rounded-full text-[12px] font-semibold ${PILL_TONES[tone]}`}>
      {icon && <Icon name={icon} size={14} strokeWidth={2.2} />}
      {children}
    </span>
  );
}

/** Long / Short badge for buy / sell */
export function DirectionBadge({ direction }: { direction: "buy" | "sell" }) {
  const long = direction === "buy";
  return (
    <span
      className={`inline-flex items-center gap-0.5 h-6 px-2 rounded-field text-[12px] font-semibold ${
        long ? "bg-success-tint text-success" : "bg-danger-tint text-danger"
      }`}
    >
      <Icon name={long ? "arrow-up" : "arrow-down"} size={13} strokeWidth={2.4} />
      {long ? "Long" : "Short"}
    </span>
  );
}

/** Label left (muted), value right */
export function InfoRow({
  label,
  value,
  valueClassName = "text-ink",
  bold,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  valueClassName?: string;
  bold?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
      <span className="text-ink-2 shrink-0">{label}</span>
      <span className={`num text-right min-w-0 ${bold ? "font-semibold" : "font-medium"} ${valueClassName}`}>{value}</span>
    </div>
  );
}

/** Numbered notes box */
export function Notes({ title = "Notes", items }: { title?: string; items: React.ReactNode[] }) {
  return (
    <div className="bg-card rounded-card p-4">
      <p className="text-[13px] font-semibold text-ink mb-2">{title}</p>
      <ol className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2 text-[12px] leading-[18px] text-ink-2">
            <span className="num font-semibold text-ink-2 shrink-0">{i + 1}.</span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const NOTICE_TONES = {
  info: { box: "bg-primary-tint text-primary", icon: "info" },
  warning: { box: "bg-warning-tint text-warning-ink", icon: "alert-circle" },
  danger: { box: "bg-danger-tint text-danger", icon: "alert-circle" },
  success: { box: "bg-success-tint text-success", icon: "check-circle" },
};

/** Inline message box */
export function Notice({
  tone = "info",
  title,
  children,
  className = "",
}: {
  tone?: keyof typeof NOTICE_TONES;
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const t = NOTICE_TONES[tone];
  return (
    <div className={`flex gap-2.5 rounded-card p-3.5 ${t.box} ${className}`}>
      <Icon name={t.icon} size={18} className="mt-px" />
      <div className="text-[12px] leading-[18px]">
        {title && <p className="font-semibold text-[13px] mb-0.5">{title}</p>}
        {children}
      </div>
    </div>
  );
}

const COIN_COLORS: Record<string, string> = {
  BTC: "#F7931A",
  ETH: "#627EEA",
  BNB: "#F0B90B",
  SOL: "#9945FF",
  XRP: "#23292F",
  ADA: "#0033AD",
  USDT: "#26A17B",
};

// Coins with a logo in /public/coins (cryptocurrency-icons, CC0 license)
const COIN_LOGOS = new Set(["BTC", "ETH", "BNB", "SOL", "XRP", "ADA", "USDT"]);

/** Round coin logo. Coins without a logo file get a colored badge with the ticker initials */
export function CoinIcon({ symbol, size = 32 }: { symbol: string; size?: number }) {
  const s = symbol.replace(/USDT$/, "") || "USDT";

  if (COIN_LOGOS.has(s)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- tiny local SVG, no optimisation needed
      <img
        src={`/coins/${s.toLowerCase()}.svg`}
        alt=""
        width={size}
        height={size}
        className="rounded-full shrink-0"
        style={{ width: size, height: size }}
        aria-hidden
      />
    );
  }

  return (
    <span
      className="rounded-full flex items-center justify-center text-white font-bold shrink-0"
      style={{
        width: size,
        height: size,
        background: COIN_COLORS[s] || "#8A8F99",
        fontSize: size * (s.length > 3 ? 0.28 : 0.34),
      }}
      aria-hidden
    >
      {s.slice(0, 4)}
    </span>
  );
}

/** Menu row: colored rounded-square icon, label, optional value, chevron */
export function MenuItem({
  icon,
  iconClass = "bg-primary-tint text-primary",
  label,
  sub,
  value,
  onClick,
  danger,
  chevron = true,
  right,
}: {
  icon: string;
  iconClass?: string;
  label: string;
  sub?: string;
  value?: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
  chevron?: boolean;
  right?: React.ReactNode;
}) {
  const content = (
    <>
      <span className={`w-9 h-9 rounded-[10px] flex items-center justify-center ${danger ? "bg-danger-tint text-danger" : iconClass}`}>
        <Icon name={icon} size={19} />
      </span>
      <span className="flex-1 min-w-0">
        <span className={`block text-[15px] font-medium ${danger ? "text-danger" : "text-ink"}`}>{label}</span>
        {sub && <span className="block text-[12px] text-ink-2 truncate">{sub}</span>}
      </span>
      {value && <span className="text-[13px] text-ink-2 shrink-0">{value}</span>}
      {right}
      {chevron && !right && <Icon name="chevron-right" size={18} className="text-ink-3" />}
    </>
  );
  if (!onClick) return <div className="flex items-center gap-3 px-4 py-3.5">{content}</div>;
  return (
    <button type="button" onClick={onClick} className="w-full flex items-center gap-3 px-4 py-3.5 text-left active:bg-card">
      {content}
    </button>
  );
}

/** White group with dividers between rows */
export function MenuGroup({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-card border border-line divide-y divide-line overflow-hidden ${className}`}>
      {children}
    </div>
  );
}
