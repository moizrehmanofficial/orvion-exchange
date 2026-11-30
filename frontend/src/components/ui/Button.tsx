"use client";

type Variant = "primary" | "success" | "danger" | "secondary" | "danger-soft" | "outline" | "ghost" | "white";
type Size = "lg" | "md" | "sm";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-white hover:bg-primary-hover active:bg-primary-hover",
  success: "bg-success text-white active:brightness-95",
  danger: "bg-danger text-white active:brightness-95",
  secondary: "bg-card text-ink active:bg-line",
  "danger-soft": "bg-danger-tint text-danger active:brightness-95",
  outline: "bg-white text-primary border border-primary/40 active:bg-primary-tint",
  ghost: "bg-transparent text-ink-2 active:bg-card",
  white: "bg-white text-primary active:bg-primary-tint",
};

const SIZES: Record<Size, string> = {
  lg: "h-12 px-5 text-[15px] rounded-card",
  md: "h-10 px-4 text-sm rounded-card",
  sm: "h-8 px-3 text-[13px] rounded-field",
};

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-block w-4 h-4 rounded-full border-2 border-current border-r-transparent animate-spin ${className}`}
      aria-hidden
    />
  );
}

export default function Button({
  variant = "primary",
  size = "lg",
  block = true,
  loading = false,
  className = "",
  children,
  disabled,
  type = "button",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  loading?: boolean;
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-colors disabled:opacity-45 disabled:pointer-events-none ${
        block ? "w-full" : ""
      } ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}
