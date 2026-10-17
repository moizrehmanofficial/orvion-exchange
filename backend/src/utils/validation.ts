const hasMaxTwoDecimals = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;

// Sirf asli number: string, object, array, NaN, Infinity sab reject
export const isValidAmount = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 && v <= 1_000_000 && hasMaxTwoDecimals(v);

export const isValidSignedAmount = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v !== 0 && Math.abs(v) <= 1_000_000 && hasMaxTwoDecimals(v);