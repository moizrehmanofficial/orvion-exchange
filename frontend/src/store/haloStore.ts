import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AccentKey, WallKey } from "@/lib/haloTheme";

export type Mode = "light" | "dark" | "auto";
export type Glass = "clear" | "tinted";

interface HaloState {
  mode: Mode;
  wall: WallKey;
  accent: AccentKey;
  glass: Glass;
  reduce: boolean;
  set: (p: Partial<Omit<HaloState, "set">>) => void;
}

// Sirf admin ki appearance yaad rakhta hai (is browser mein)
export const useHalo = create<HaloState>()(
  persist(
    (set) => ({
      mode: "dark",
      wall: "ash",
      accent: "blue",
      glass: "tinted",
      reduce: false,
      set: (p) => set(p),
    }),
    { name: "orvion-halo" }
  )
);