"use client";

import { useEffect } from "react";
import Icon from "./Icon";
import Button from "./Button";

const useEscape = (onClose: () => void) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
};

/** Sheet that slides up from the bottom, 16px top corners */
export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
}) {
  useEscape(onClose);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-center items-end" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/45 animate-fade-in" onClick={onClose} />
      <div className="relative w-full max-w-[480px] bg-white rounded-t-sheet max-h-[86dvh] flex flex-col animate-sheet-up pb-[env(safe-area-inset-bottom)]">
        <div className="pt-2.5 flex justify-center">
          <span className="w-9 h-1 rounded-full bg-line" />
        </div>
        {title && (
          <div className="flex items-center justify-between px-4 pt-2 pb-3">
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 -mr-2 flex items-center justify-center text-ink-2 rounded-full active:bg-card"
            >
              <Icon name="close" size={20} />
            </button>
          </div>
        )}
        <div className="overflow-y-auto px-4 pb-5">{children}</div>
      </div>
    </div>
  );
}

const TONES = {
  primary: { bg: "bg-primary-tint", fg: "text-primary", btn: "primary" as const },
  danger: { bg: "bg-danger-tint", fg: "text-danger", btn: "danger" as const },
  warning: { bg: "bg-warning-tint", fg: "text-warning-ink", btn: "primary" as const },
  success: { bg: "bg-success-tint", fg: "text-success", btn: "primary" as const },
};

/** Centered confirmation: icon, message, primary Confirm + secondary Cancel */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  icon = "alert-circle",
  tone = "primary",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  loading,
  hideCancel,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: React.ReactNode;
  message?: React.ReactNode;
  icon?: string;
  tone?: keyof typeof TONES;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  hideCancel?: boolean;
}) {
  useEscape(onClose);
  if (!open) return null;
  const t = TONES[tone];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-6" role="alertdialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/45 animate-fade-in" onClick={onClose} />
      <div className="relative w-full max-w-[340px] bg-white rounded-sheet p-6 text-center animate-pop-in">
        <div className={`w-14 h-14 mx-auto mb-4 rounded-full flex items-center justify-center ${t.bg} ${t.fg}`}>
          <Icon name={icon} size={28} />
        </div>
        <h2 className="text-base font-semibold text-ink mb-1.5">{title}</h2>
        {message && <div className="text-sm text-ink-2 leading-5 mb-5">{message}</div>}
        <div className={`flex flex-col gap-2 ${message ? "" : "mt-5"}`}>
          <Button variant={t.btn} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
          {!hideCancel && (
            <Button variant="secondary" onClick={onClose} disabled={loading}>
              {cancelLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
