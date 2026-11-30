"use client";

import { forwardRef, useState } from "react";
import Icon from "./Icon";

const BASE_INPUT =
  "w-full h-12 rounded-field bg-card border border-transparent px-3.5 text-[15px] text-ink placeholder:text-ink-3 outline-none transition-colors focus:border-primary focus:bg-white disabled:opacity-60";

export const inputClass = (error?: string | boolean) =>
  `${BASE_INPUT} ${error ? "border-danger! bg-white" : ""}`;

/** Label + control + hint or error text under it */
export function Field({
  label,
  right,
  hint,
  error,
  children,
  className = "mb-4",
  htmlFor,
}: {
  label?: React.ReactNode;
  right?: React.ReactNode;
  hint?: React.ReactNode;
  error?: string;
  children: React.ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div className={className}>
      {(label || right) && (
        <div className="flex items-center justify-between mb-1.5">
          {label && (
            <label htmlFor={htmlFor} className="text-[13px] font-medium text-ink">
              {label}
            </label>
          )}
          {right && <div className="text-[12px] text-ink-2 num">{right}</div>}
        </div>
      )}
      {children}
      {error ? (
        <p className="text-[12px] text-danger mt-1.5 flex items-center gap-1" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-ink-2 mt-1.5">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { error?: string | boolean }>(
  function Input({ error, className = "", ...rest }, ref) {
    return <input ref={ref} className={`${inputClass(error)} ${className}`} {...rest} />;
  }
);

/** Masked input with an eye toggle */
export function PasswordInput({
  error,
  className = "",
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { error?: string | boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input type={show ? "text" : "password"} className={`${inputClass(error)} pr-12 ${className}`} {...rest} />
      <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-ink-2"
      >
        <Icon name={show ? "eye-off" : "eye"} size={20} />
      </button>
    </div>
  );
}

/** Amount input with a unit suffix and a "Max" button */
export function AmountInput({
  value,
  onChange,
  unit = "USDT",
  onMax,
  error,
  placeholder = "0.00",
  ...rest
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
  value: string;
  onChange: (v: string) => void;
  unit?: string;
  onMax?: () => void;
  error?: string | boolean;
}) {
  return (
    <div className="relative">
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          // Digits and one dot, at most 2 decimals
          const v = e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
          if (/^\d*(\.\d{0,2})?$/.test(v)) onChange(v);
        }}
        className={`${inputClass(error)} num pr-32 text-base font-semibold`}
        {...rest}
      />
      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2.5">
        <span className="text-[13px] text-ink-2 font-medium">{unit}</span>
        {onMax && (
          <>
            <span className="w-px h-4 bg-line" />
            <button type="button" onClick={onMax} className="text-[13px] font-semibold text-primary">
              Max
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** Large centered input for 6-digit codes */
export function CodeInput({
  value,
  onChange,
  error,
  ...rest
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
  value: string;
  onChange: (v: string) => void;
  error?: string | boolean;
}) {
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      placeholder="000000"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
      className={`${inputClass(error)} num text-center text-xl font-semibold tracking-[0.45em] placeholder:tracking-[0.45em]`}
      {...rest}
    />
  );
}

/** Rounded switch */
export function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      disabled={disabled}
      className={`relative w-11 h-[26px] rounded-full transition-colors shrink-0 disabled:opacity-50 ${
        checked ? "bg-primary" : "bg-ink-3"
      }`}
    >
      <span
        className={`absolute top-[3px] left-[3px] w-5 h-5 bg-white rounded-full shadow transition-transform ${
          checked ? "translate-x-[18px]" : ""
        }`}
      />
    </button>
  );
}
