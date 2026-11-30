"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useHalo } from "@/store/haloStore";
import { ACCENTS, wallCSS } from "@/lib/haloTheme";
import "@/components/halo/halo.css";

interface Layer {
  id: number;
  css: string;
}

export default function HaloRoot({ children }: { children: React.ReactNode }) {
  const { mode, wall, accent, glass, reduce } = useHalo();
  // false on the server and during hydration, true in the browser after that
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [hour, setHour] = useState(12);

  // Schedule mode: check every minute, Light from 6 AM to 6 PM
  useEffect(() => {
    const tick = () => setHour(new Date().getHours());
    tick();
    const t = setInterval(tick, 60000);
    return () => clearInterval(t);
  }, []);
  const [layers, setLayers] = useState<Layer[]>([]);

  // Auto = based on the device time: Light from 6 AM to 6 PM, Dark otherwise
  const light = mounted && (mode === "auto" ? hour >= 6 && hour < 18 : mode === "light");
  const css = wallCSS(wall, light);

  // The new wallpaper is added on top and fades in; the old one is removed afterwards
  const [layerCss, setLayerCss] = useState<string | null>(null);
  if (mounted && css !== layerCss) {
    setLayerCss(css);
    setLayers((l) => [...l, { id: (l[l.length - 1]?.id ?? 0) + 1, css }]);
  }

  useEffect(() => {
    if (layers.length < 2) return;
    const newest = layers[layers.length - 1].id;
    const t = setTimeout(() => setLayers((l) => l.filter((x) => x.id >= newest)), 950);
    return () => clearTimeout(t);
  }, [layers]);

  const cls = ["halo", light ? "light" : "", mounted && glass === "clear" ? "clear" : "", mounted && reduce ? "reduce" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cls} style={{ "--accent": ACCENTS[mounted ? accent : "blue"].c } as React.CSSProperties}>
      {layers.map((l) => (
        <div key={l.id} className="halo-wall" style={{ background: l.css }} />
      ))}
      <div className="halo-app">{children}</div>
    </div>
  );
}