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

// Opens a banner link only if it is https:// (new tab) or a path inside the app (same tab).
// Anything else (javascript:, data:, http:) is ignored.
const openBannerLink = (link?: string) => {
  if (!link) return;
  if (/^\/(?!\/)/.test(link)) {
    window.location.assign(link);
    return;
  }
  try {
    if (new URL(link).protocol === "https:") window.open(link, "_blank", "noopener,noreferrer");
  } catch {
    // not a valid URL, ignore
  }
};

// Banners can be any size. The box takes the image's own shape (width / height),
// kept between a square and a very wide strip so the home page never breaks.
const DEFAULT_RATIO = 16 / 9;
const MIN_RATIO = 1; // tallest allowed: square
const MAX_RATIO = 4; // widest allowed: 4:1 strip
const clampRatio = (r: number) => Math.min(MAX_RATIO, Math.max(MIN_RATIO, r));

// Shows the whole image without cropping. If the shape had to be clamped,
// a blurred copy of the same image fills the empty sides.
function BannerImage({ banner, onRatio }: { banner: Banner; onRatio: (r: number) => void }) {
  return (
    <div className="relative w-full h-full overflow-hidden bg-card">
      <img
        src={banner.imageUrl}
        alt=""
        aria-hidden
        className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-60 pointer-events-none"
        draggable={false}
      />
      <img
        src={banner.imageUrl}
        alt={banner.title || "Banner"}
        className="relative w-full h-full object-contain pointer-events-none"
        draggable={false}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth && img.naturalHeight) onRatio(img.naturalWidth / img.naturalHeight);
        }}
      />
    </div>
  );
}

function AutoBannerSlider({ banners }: { banners: Banner[] }) {
  const [index, setIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startX = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);
  // Each banner's own width/height ratio, measured when its image loads
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const activeRatio = clampRatio(ratios[banners[index]?._id] ?? DEFAULT_RATIO);

  // Auto-slide: runs only while the user is not dragging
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
    const threshold = width * 0.2; // a swipe of more than 20% changes the slide

    if (dragOffset < -threshold && index < banners.length - 1) {
      setIndex((prev) => prev + 1);
    } else if (dragOffset > threshold && index > 0) {
      setIndex((prev) => prev - 1);
    }

    setDragOffset(0);
    setIsDragging(false);
  };

  const handleClick = (link?: string) => {
    // If the user dragged (even if a click also fires), do not open the link
    if (Math.abs(dragOffset) > 5) return;
    openBannerLink(link);
  };


  return (
    <div>
      <div
        ref={containerRef}
        className="relative w-full rounded-card overflow-hidden select-none touch-pan-y transition-[aspect-ratio] duration-300"
        style={{ aspectRatio: activeRatio }}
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
            // Percent-based, so it stays correct at any screen width and after a resize
            transform: `translateX(calc(${-index * 100}% + ${dragOffset}px))`,
            transition: isDragging ? "none" : "transform 0.35s ease-out",
          }}
        >
          {banners.map((b) => (
            <button
              key={b._id}
              onClick={() => handleClick(b.link)}
              className="w-full h-full shrink-0"
            >
              <BannerImage banner={b} onRatio={(r) => setRatios((prev) => ({ ...prev, [b._id]: r }))} />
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
                i === index ? "w-4 bg-primary" : "w-1.5 bg-ink-3/50"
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
  const [fixedRatio, setFixedRatio] = useState(DEFAULT_RATIO);
  const autoBanners = banners?.filter((b) => b.type === "auto") || [];

  if (!fixedBanner && autoBanners.length === 0) return null;

  return (
    <div className="mb-4">
      {fixedBanner && (
        <button
          onClick={() => openBannerLink(fixedBanner.link)}
          className="w-full rounded-card overflow-hidden mb-3 block animate-[fadeIn_0.4s_ease-out]"
        >
          <div style={{ aspectRatio: clampRatio(fixedRatio) }}>
            <BannerImage banner={fixedBanner} onRatio={setFixedRatio} />
          </div>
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