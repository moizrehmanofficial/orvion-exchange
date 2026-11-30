"use client";

import { useState } from "react";

interface AvatarProps {
  avatarKey?: string | null;
  size?: number;
  fallbackLetter?: string;
  className?: string;
}

export default function Avatar({ avatarKey: rawKey, size = 48, fallbackLetter = "U", className = "" }: AvatarProps) {
  const [failedKey, setFailedKey] = useState<string | null>(null);

  // If nothing is chosen, use the default d1 (the logo avatar)
  const avatarKey = rawKey || "d1";

  // If the image fails to load, show a circle with the initial
  if (failedKey === avatarKey) {
    return (
      <div
        className={`rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-semibold shrink-0 ${className}`}
        style={{ width: size, height: size, fontSize: size * 0.4 }}
      >
        {fallbackLetter.toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={`/avatars/${avatarKey}.jpg`}
      alt="Avatar"
      width={size}
      height={size}
      loading="lazy"
      draggable={false}
      onError={() => setFailedKey(avatarKey)}
      className={`rounded-full object-cover bg-slate-100 shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}