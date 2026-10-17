"use client";

import { useState, useEffect, useRef, TouchEvent, MouseEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";

interface Banner {
  _id: string;
  imageUrl: string;
  title?: string;
  link?: string;
  type: "fixed" | "auto";
}

function AutoBannerSlider({ banners }: { banners: Banner[] }) {
  const [index, setIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startX = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-slide — sirf tab chalega jab user khud drag nahi kar raha
  useEffect(() => {
    if (banners.length <= 1 || isDragging) return;
    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % banners.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [banners.length, isDragging]);

  const handleStart = (clientX: number) => {
    startX.current = clientX;
    setIsDragging(true);
  };

  const handleMove = (clientX: number) => {
    if (!isDragging) return;
    setDragOffset(clientX - startX.current);
  };

  const handleEnd = () => {
    if (!isDragging) return;
    const width = containerRef.current?.clientWidth || 1;
    const threshold = width * 0.2; // 20% se zyada swipe kiya to slide change ho

    if (dragOffset < -threshold && index < banners.length - 1) {
      setIndex((prev) => prev + 1);
    } else if (dragOffset > threshold && index > 0) {
      setIndex((prev) => prev - 1);
    }

    setDragOffset(0);
    setIsDragging(false);
  };

  const handleClick = (link?: string) => {
    // Agar user ne drag kiya hai (chahe click bhi trigger ho jaye), link mat kholo
    if (Math.abs(dragOffset) > 5) return;
    if (link) window.open(link, "_blank");
  };

  const width = containerRef.current?.clientWidth || 0;
  const baseTranslate = -index * width;
  const translate = baseTranslate + dragOffset;

  return (
    <div>
      <div
        ref={containerRef}
        className="relative w-full h-44 rounded-2xl overflow-hidden shadow-sm select-none touch-pan-y"
        onTouchStart={(e: TouchEvent) => handleStart(e.touches[0].clientX)}
        onTouchMove={(e: TouchEvent) => handleMove(e.touches[0].clientX)}
        onTouchEnd={handleEnd}
        onMouseDown={(e: MouseEvent) => handleStart(e.clientX)}
        onMouseMove={(e: MouseEvent) => isDragging && handleMove(e.clientX)}
        onMouseUp={handleEnd}
        onMouseLeave={() => isDragging && handleEnd()}
      >
        <div
          className="flex h-full"
          style={{
            transform: `translateX(${translate}px)`,
            transition: isDragging ? "none" : "transform 0.35s ease-out",
          }}
        >
          {banners.map((b) => (
            <button
              key={b._id}
              onClick={() => handleClick(b.link)}
              className="w-full h-full shrink-0"
              style={{ width: width || "100%" }}
            >
              <img
                src={b.imageUrl}
                alt={b.title || "Banner"}
                className="w-full h-full object-cover pointer-events-none"
                draggable={false}
              />
            </button>
          ))}
        </div>
      </div>

      {banners.length > 1 && (
        <div className="flex justify-center gap-1.5 mt-2">
          {banners.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === index ? "w-4 bg-blue-600" : "w-1.5 bg-slate-200"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function BannerCarousel() {
  const { data: banners } = useQuery<Banner[]>({
    queryKey: ["banners"],
    queryFn: async () => (await apiClient.get("/banners")).data,
  });

  const fixedBanner = banners?.find((b) => b.type === "fixed");
  const autoBanners = banners?.filter((b) => b.type === "auto") || [];

  if (!fixedBanner && autoBanners.length === 0) return null;

  return (
    <div className="mb-5">
      {fixedBanner && (
        <button
          onClick={() => fixedBanner.link && window.open(fixedBanner.link, "_blank")}
          className="w-full rounded-2xl overflow-hidden shadow-sm mb-3 block animate-[fadeIn_0.4s_ease-out]"
        >
          <img
            src={fixedBanner.imageUrl}
            alt={fixedBanner.title || "Banner"}
            className="w-full h-44 object-cover"
          />
        </button>
      )}

      {autoBanners.length > 0 && <AutoBannerSlider banners={autoBanners} />}

      <style jsx global>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: scale(0.98);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>
    </div>
  );
}