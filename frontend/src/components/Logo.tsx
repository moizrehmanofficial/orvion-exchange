"use client";

interface LogoProps {
  size?: number;
  className?: string;
}

// Ek hi jagah se logo, taake size ya file badalni ho to sirf yahan badalna pade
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