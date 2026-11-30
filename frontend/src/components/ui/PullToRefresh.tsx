"use client";

import { useRef, useState } from "react";
import Icon from "./Icon";

const THRESHOLD = 64;

/** Find the element that actually scrolls (the app frame), so we only pull at the very top */
const scrollParent = (el: HTMLElement | null): HTMLElement | null => {
  let node = el?.parentElement ?? null;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
    node = node.parentElement;
  }
  return null;
};

export default function PullToRefresh({
  onRefresh,
  children,
}: {
  onRefresh: () => Promise<unknown>;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const startY = useRef<number | null>(null);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const onTouchStart = (e: React.TouchEvent) => {
    if (refreshing) return;
    const sp = scrollParent(ref.current);
    startY.current = !sp || sp.scrollTop <= 0 ? e.touches[0].clientY : null;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null) return;
    const dy = e.touches[0].clientY - startY.current;
    // Resistance: the further you pull, the slower it moves
    setPull(dy > 0 ? Math.min(96, dy * 0.5) : 0);
  };

  const onTouchEnd = async () => {
    if (startY.current === null) return;
    startY.current = null;
    if (pull >= THRESHOLD) {
      setRefreshing(true);
      setPull(THRESHOLD * 0.75);
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
        setPull(0);
      }
    } else {
      setPull(0);
    }
  };

  return (
    <div ref={ref} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
      <div
        className="flex justify-center items-end overflow-hidden text-primary transition-[height] duration-200"
        style={{ height: pull }}
        aria-hidden={!refreshing}
      >
        <span
          className={`mb-2 w-8 h-8 rounded-full bg-white shadow flex items-center justify-center ${refreshing ? "animate-spin" : ""}`}
          style={{ transform: refreshing ? undefined : `rotate(${pull * 4}deg)`, opacity: Math.min(1, pull / THRESHOLD) }}
        >
          <Icon name="refresh" size={18} />
        </span>
      </div>
      {children}
    </div>
  );
}
