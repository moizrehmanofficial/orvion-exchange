"use client";

interface LogoProps {
  size?: number;
  className?: string;
}

// One place for the logo, so changing its size or file only happens here
export default function Logo({ size = 56, className = "" }: LogoProps) {
  return (
    <img
      src="/icon-512.png"
      alt="Orvion Exchange"
      width={size}
      height={size}
      className={`rounded-2xl object-contain ${className}`}
      draggable={false}
    />
  );
}