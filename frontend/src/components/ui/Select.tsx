"use client";

import { useState } from "react";
import Icon from "./Icon";
import { BottomSheet } from "./Overlay";

export interface SelectOption {
  value: string;
  label: React.ReactNode;
  sub?: React.ReactNode;
  icon?: React.ReactNode;
  disabled?: boolean;
}

/** Looks like an input; tapping it opens a bottom sheet list */
export default function Select({
  value,
  onChange,
  options,
  placeholder = "Select",
  title,
  leftIcon,
  error,
  disabled,
  footer,
}: {
  value: string;
  onChange: (v: string) => void;
  options: SelectOption[];
  placeholder?: string;
  title?: string;
  leftIcon?: React.ReactNode;
  error?: string | boolean;
  disabled?: boolean;
  /** Extra content under the list, such as an "Add address" link */
  footer?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  const readOnly = options.length <= 1 && !!selected;

  return (
    <>
      <button
        type="button"
        onClick={() => !readOnly && setOpen(true)}
        disabled={disabled}
        aria-haspopup="listbox"
        className={`w-full h-12 rounded-field bg-card border px-3.5 flex items-center gap-2.5 text-left transition-colors disabled:opacity-60 ${
          error ? "border-danger bg-white" : "border-transparent"
        }`}
      >
        {leftIcon && <span className="text-ink-2">{leftIcon}</span>}
        {selected?.icon}
        <span className={`flex-1 min-w-0 truncate text-[15px] ${selected ? "text-ink font-medium" : "text-ink-3"}`}>
          {selected ? selected.label : placeholder}
        </span>
        {!readOnly && <Icon name="chevron-down" size={18} className="text-ink-2" />}
      </button>

      <BottomSheet open={open} onClose={() => setOpen(false)} title={title || placeholder}>
        <ul role="listbox" className="-mx-1">
          {options.map((o) => {
            const active = o.value === value;
            return (
              <li key={o.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  disabled={o.disabled}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-3 rounded-card text-left disabled:opacity-40 ${
                    active ? "bg-primary-tint" : "active:bg-card"
                  }`}
                >
                  {o.icon}
                  <span className="flex-1 min-w-0">
                    <span className={`block text-[15px] truncate ${active ? "text-primary font-semibold" : "text-ink"}`}>
                      {o.label}
                    </span>
                    {o.sub && <span className="block text-[12px] text-ink-2 truncate mt-0.5">{o.sub}</span>}
                  </span>
                  {active && <Icon name="check" size={20} className="text-primary" />}
                </button>
              </li>
            );
          })}
        </ul>
        {footer}
      </BottomSheet>
    </>
  );
}
