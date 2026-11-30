"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { create } from "zustand";

export interface ToastInput {
  text: string;
  tone?: string;
  undo?: () => void;
  ms?: number;
}
type Toast = ToastInput & { id: number };

interface IslandState {
  toast: Toast | null;
  show: (t: ToastInput) => void;
  hide: () => void;
}

let seq = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

export const useIsland = create<IslandState>((set) => ({
  toast: null,
  show: (t) => {
    clearTimeout(timer);
    set({ toast: { ...t, id: ++seq } });
    timer = setTimeout(() => set({ toast: null }), t.ms ?? (t.undo ? 5000 : 2600));
  },
  hide: () => {
    clearTimeout(timer);
    set({ toast: null });
  },
}));

// From anywhere: islandToast({ text: "Withdrawal approved" })
export const islandToast = (t: ToastInput) => useIsland.getState().show(t);

export default function Island() {
  const toast = useIsland((s) => s.toast);
  const hide = useIsland((s) => s.hide);
  const innerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 120, h: 36 });

  // Keep the last toast so its text stays visible while the island closes
  const [lastToast, setLastToast] = useState<Toast | null>(null);
  if (toast && toast !== lastToast) setLastToast(toast);
  const shown = toast || lastToast;

  useLayoutEffect(() => {
    if (toast && innerRef.current) {
      setSize({ w: innerRef.current.offsetWidth, h: innerRef.current.offsetHeight });
    }
  }, [toast]);

  return (
    <div
      className={`island${toast ? " on" : ""}`}
      style={toast ? { width: size.w, height: size.h } : undefined}
      role="status"
      aria-live="polite"
    >
      {shown && (
        <div ref={innerRef} className="isl-toast" key={shown.id}>
          <span className="ti" style={{ background: shown.tone || "var(--accent)" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5 10 17 19 7" />
            </svg>
          </span>
          <span className="tt">{shown.text}</span>
          {shown.undo && (
            <button
              className="isl-undo"
              onClick={() => {
                const u = shown.undo;
                hide();
                if (u) u();
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}