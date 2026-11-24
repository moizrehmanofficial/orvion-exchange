"use client";

import { useEffect, useState } from "react";
import { useHalo } from "@/store/haloStore";
import { ACCENTS, wallCSS } from "@/lib/haloTheme";
import "@/components/halo/halo.css";

interface Layer {
  id: number;
  css: string;
}

export default function HaloRoot({ children }: { children: React.ReactNode }) {
  const { mode, wall, accent, glass, reduce } = useHalo();
  const [mounted, setMounted] = useState(false);
  const [hour, setHour] = useState(12);

  // Schedule mode: har minute check, 6 AM se 6 PM tak Light
  useEffect(() => {
    const tick = () => setHour(new Date().getHours());
    tick();
    const t = setInterval(tick, 60000);
    return () => clearInterval(t);
  }, []);
  const [layers, setLayers] = useState<Layer[]>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Auto = device ke time ke hisaab se: 6 AM se 6 PM Light, baaki Dark
  const light = mounted && (mode === "auto" ? hour >= 6 && hour < 18 : mode === "light");
  const css = wallCSS(wall, light);

  // Naya wallpaper upar aata hai aur fade-in hota hai, purana baad mein hat jata hai
  useEffect(() => {
    if (!mounted) return;
    const id = Date.now();
    setLayers((l) => [...l, { id, css }]);
    const t = setTimeout(() => setLayers((l) => l.filter((x) => x.id >= id)), 950);
    return () => clearTimeout(t);
  }, [css, mounted]);

  const cls = ["halo", light ? "light" : "", mounted && glass === "clear" ? "clear" : "", mounted && reduce ? "reduce" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cls} style={{ ["--accent" as any]: ACCENTS[mounted ? accent : "blue"].c }}>
      {layers.map((l) => (
        <div key={l.id} className="halo-wall" style={{ background: l.css }} />
      ))}
      <div className="halo-app">{children}</div>
    </div>
  );
}