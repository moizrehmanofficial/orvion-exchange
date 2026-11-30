// One place for number and date formatting in the user app.
// Amounts always show 2 decimals, crypto quantities up to 6, with thousands separators.

const toNumber = (v: unknown): number => {
  const n = typeof v === "string" ? parseFloat(v) : Number(v);
  return Number.isFinite(n) ? n : 0;
};

export const fmtNumber = (v: unknown, minDecimals = 2, maxDecimals = minDecimals): string =>
  toNumber(v).toLocaleString("en-US", { minimumFractionDigits: minDecimals, maximumFractionDigits: maxDecimals });

/** 1234.5 -> "1,234.50" */
export const fmtAmount = (v: unknown): string => fmtNumber(v, 2, 2);

/** 1234.5 -> "$1,234.50" (negative values keep the sign in front) */
export const fmtUsd = (v: unknown): string => {
  const n = toNumber(v);
  return `${n < 0 ? "-" : ""}$${fmtAmount(Math.abs(n))}`;
};

/** Crypto quantity: up to 6 decimals, trailing zeros dropped */
export const fmtQty = (v: unknown): string => fmtNumber(v, 0, 6);

/** Market price: more decimals for small prices */
export const priceDecimals = (price: number): number => (price >= 100 ? 2 : price >= 1 ? 4 : 6);
export const fmtPrice = (v: unknown): string => {
  const n = toNumber(v);
  return fmtNumber(n, priceDecimals(n), priceDecimals(n));
};

/** 2.1 -> "+2.10%", -1.3 -> "-1.30%" */
export const fmtPct = (v: unknown): string => {
  const n = toNumber(v);
  return `${n > 0 ? "+" : n < 0 ? "-" : ""}${fmtAmount(Math.abs(n))}%`;
};

/** 1234567 -> "1.23M" */
export const fmtCompact = (v: unknown): string =>
  toNumber(v).toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 });

export const fmtDateTime = (v: string | number | Date): string =>
  new Date(v).toLocaleString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

export const fmtDate = (v: string | number | Date): string =>
  new Date(v).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

export const fmtTime = (v: string | number | Date): string =>
  new Date(v).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

/** "TXk7r2Lq8mVb3nPz5WcY" -> "TXk7r2...5WcY" */
export const truncateMiddle = (s: string, head = 6, tail = 4): string =>
  s.length <= head + tail + 3 ? s : `${s.slice(0, head)}...${s.slice(-tail)}`;

/** "BTCUSDT" -> "BTC" */
export const baseAsset = (symbol: string): string => symbol.replace(/USDT$/, "");
