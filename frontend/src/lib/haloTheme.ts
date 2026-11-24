export const ACCENTS = {
  blue: { n: "Blue", c: "#4c8dff" },
  violet: { n: "Violet", c: "#8b5cf6" },
  pink: { n: "Pink", c: "#ec3f7c" },
  orange: { n: "Orange", c: "#f97316" },
  green: { n: "Green", c: "#22c55e" },
  graphite: { n: "Graphite", c: "#8e8e93" },
} as const;

export const WALLS = {
  ash: ["#6b7385", "#3d4452", "#7c8496"],
  sand: ["#b8864a", "#7a5530", "#d4a464"],
  sage: ["#6f9480", "#3f5c4c", "#8fae96"],
  aurora: ["#3b5bdb", "#5f3dc4", "#0c8599"],
  smoke: ["#3a3b41", "#24252a", "#4a4b52"],
  tide: ["#1c7ed6", "#0b7285", "#3b5bdb"],
  bloom: ["#d6336c", "#7048e8", "#1c7ed6"],
  ember: ["#e8590c", "#c92a2a", "#f59f00"],
  grove: ["#2f9e44", "#74b816", "#0c8599"],
  dusk: ["#6741d9", "#3b2a8c", "#9c36b5"],
} as const;

export type AccentKey = keyof typeof ACCENTS;
export type WallKey = keyof typeof WALLS;

const hexA = (h: string, a: number) => h + Math.round(a * 255).toString(16).padStart(2, "0");

export const wallCSS = (name: WallKey, light: boolean) => {
  const c = WALLS[name] || WALLS.ash;
  const base = light ? "#eceef3" : "#08090c";
  const a = light ? 0.4 : 0.55;
  return `radial-gradient(55% 45% at 8% 10%,${hexA(c[0], a)},transparent 70%),radial-gradient(45% 40% at 94% 6%,${hexA(c[1], a * 0.9)},transparent 70%),radial-gradient(60% 50% at 78% 98%,${hexA(c[2], a * 0.85)},transparent 70%),radial-gradient(40% 38% at 28% 82%,${hexA(c[1], a * 0.5)},transparent 70%),${base}`;
};