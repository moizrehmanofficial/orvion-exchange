"use client";

import { create } from "zustand";
import Icon from "./Icon";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

interface ToastState {
  items: ToastItem[];
  push: (type: ToastType, message: string) => void;
  remove: (id: number) => void;
}

let nextId = 1;

const useToastStore = create<ToastState>((set, get) => ({
  items: [],
  push: (type, message) => {
    const id = nextId++;
    // Keep at most 3 on screen
    set({ items: [...get().items.slice(-2), { id, type, message }] });
    setTimeout(() => get().remove(id), type === "error" ? 4500 : 2600);
  },
  remove: (id) => set({ items: get().items.filter((t) => t.id !== id) }),
}));

export const toast = {
  success: (message: string) => useToastStore.getState().push("success", message),
  error: (message: string) => useToastStore.getState().push("error", message),
  info: (message: string) => useToastStore.getState().push("info", message),
};

const STYLES: Record<ToastType, { icon: string; color: string }> = {
  success: { icon: "check-circle", color: "text-success" },
  error: { icon: "x-circle", color: "text-danger" },
  info: { icon: "info", color: "text-primary" },
};

export function Toaster() {
  const items = useToastStore((s) => s.items);
  const remove = useToastStore((s) => s.remove);

  return (
    <div
      className="fixed top-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-[70] px-4 pt-[calc(env(safe-area-inset-top)+12px)] flex flex-col gap-2 pointer-events-none"
      aria-live="polite"
    >
      {items.map((t) => {
        const s = STYLES[t.type];
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => remove(t.id)}
            role={t.type === "error" ? "alert" : "status"}
            className="pointer-events-auto flex items-start gap-2.5 bg-white rounded-card px-3.5 py-3 shadow-[0_8px_24px_rgba(16,24,40,0.14)] text-left animate-toast-in"
          >
            <span className={s.color}>
              <Icon name={s.icon} size={20} />
            </span>
            <span className="text-sm text-ink leading-5">{t.message}</span>
          </button>
        );
      })}
    </div>
  );
}
