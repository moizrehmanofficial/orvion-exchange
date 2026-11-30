export type AvatarTier = "free" | "premium" | "ultra";

export interface AvatarItem {
  key: string;
  tier: AvatarTier;
  price: number;
}

// To change prices, change them here only
const PREMIUM_PRICE = 9.99;
const ULTRA_PRICE = 19.99;

export const DEFAULT_AVATAR_KEY = "d1";

export const AVATARS: AvatarItem[] = [
  { key: DEFAULT_AVATAR_KEY, tier: "free", price: 0 },
  ...Array.from({ length: 20 }, (_, i): AvatarItem => ({ key: `a${i + 1}`, tier: "free", price: 0 })),
  ...Array.from({ length: 8 }, (_, i): AvatarItem => ({ key: `p${i + 1}`, tier: "premium", price: PREMIUM_PRICE })),
  ...Array.from({ length: 2 }, (_, i): AvatarItem => ({ key: `up${i + 1}`, tier: "ultra", price: ULTRA_PRICE })),
];

export const getAvatar = (key: unknown): AvatarItem | undefined =>
  typeof key === "string" ? AVATARS.find((a) => a.key === key) : undefined;