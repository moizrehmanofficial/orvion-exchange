import { Request } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { redisClient } from "../config/redis";

const createRedisStore = (prefix: string) =>
  new RedisStore({
    // @ts-ignore ioredis ka call() signature rate-limit-redis ke type se thoda alag hai, runtime par theek hai
    sendCommand: (...args: string[]) => redisClient.call(...args),
    prefix,
  });

// Kis cheez ko gina jaye: login ke baad userId, warna body mein email/username, warna IP.
// Isse ek IP par hazaron users hon (mobile networks) to bhi koi doosre ka hissa nahi khata.
const identityKey = (req: Request): string => {
  const userId = (req as any).userId;
  if (userId) return `u:${userId}`;

  const raw = req.body?.identifier ?? req.body?.email;
  if (typeof raw === "string" && raw.trim()) return `a:${raw.toLowerCase().trim().slice(0, 100)}`;

  return `ip:${ipKeyGenerator(req.ip ?? "")}`;
};

const make = (
  prefix: string,
  windowMs: number,
  max: number,
  message: string,
  opts: { byIdentity?: boolean; skipSuccessfulRequests?: boolean; failOpen?: boolean } = {}
) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: opts.skipSuccessfulRequests ?? false,
    // true ho to Redis ke masle par limiter request ko guzaar deta hai, error nahi deta
    passOnStoreError: opts.failOpen ?? false,
    store: createRedisStore(prefix),
    message: { message },
    ...(opts.byIdentity ? { keyGenerator: identityKey } : {}),
  });

// Poori app ka safety-net: sirf bhaage hue clients (loops, bugs) ko rokta hai.
// Asli hifazat neeche wale per-account limiters se hai. Volumetric DDoS ke liye Cloudflare lagao.
export const globalLimiter = make("rl:global:", 60_000, 3000, "Too many requests, please slow down", {
  failOpen: true,
});

// Login, register-verify, reset, withdrawal: sirf NAAKAAM attempts gine jate hain.
// Do layers: ek account par 10/min, aur ek network par 120/min.
export const authLimiter = [
  make("rl:auth-ip:", 60_000, 120, "Too many failed attempts from this network, please try again in a minute", {
    skipSuccessfulRequests: true,
  }),
  make("rl:auth-id:", 60_000, 10, "Too many failed attempts, please try again in a minute", {
    byIdentity: true,
    skipSuccessfulRequests: true,
  }),
];

// OTP bhejna: ek email par 3 per 5 min (kisi ko email-bomb nahi kar sakte),
// aur ek network par 30 per 5 min (ek IP se hazaron alag emails par spray nahi ho sakta).
export const otpLimiter = [
  make("rl:otp-ip:", 5 * 60_000, 30, "Too many OTP requests from this network, please wait a few minutes"),
  make("rl:otp-id:", 5 * 60_000, 3, "Too many OTP requests, please wait a few minutes", { byIdentity: true }),
];

// 2FA code: 6 digits hain, isliye ek user ke liye 10 minute mein sirf 8 galat guesses
export const twoFALimiter = make("rl:2fa:", 10 * 60_000, 8, "Too many incorrect codes, please try again later", {
  byIdentity: true,
  skipSuccessfulRequests: true,
});