import { Request } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { redisClient } from "../config/redis";

const createRedisStore = (prefix: string) =>
  new RedisStore({
    // @ts-ignore ioredis call() signature differs slightly from the rate-limit-redis type; it works at runtime
    sendCommand: (...args: string[]) => redisClient.call(...args),
    prefix,
  });

// What gets counted: the userId after login, otherwise the email/username in the body, otherwise the IP.
// That way, even with thousands of users behind one IP (mobile networks), nobody uses up another's quota.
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
  opts: { byIdentity?: boolean; skipSuccessfulRequests?: boolean; skipFailedRequests?: boolean; failOpen?: boolean } = {}
) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: opts.skipSuccessfulRequests ?? false,
    skipFailedRequests: opts.skipFailedRequests ?? false,
    // When true, a Redis problem lets the request through instead of returning an error
    passOnStoreError: opts.failOpen ?? false,
    store: createRedisStore(prefix),
    message: { message },
    ...(opts.byIdentity ? { keyGenerator: identityKey } : {}),
  });

// App-wide safety net: only stops runaway clients (loops, bugs).
// The real protection comes from the per-account limiters below. Use Cloudflare for volumetric DDoS.
export const globalLimiter = make("rl:global:", 60_000, 3000, "Too many requests, please slow down", {
  failOpen: true,
});

// Login, register-verify, reset, withdrawal: only FAILED attempts are counted.
// Two layers: 10/min per account and 120/min per network.
export const authLimiter = [
  make("rl:auth-ip:", 60_000, 120, "Too many failed attempts from this network, please try again in a minute", {
    skipSuccessfulRequests: true,
  }),
  make("rl:auth-id:", 60_000, 10, "Too many failed attempts, please try again in a minute", {
    byIdentity: true,
    skipSuccessfulRequests: true,
  }),
];

// Sending an OTP: 3 per 5 min per email (nobody can email-bomb someone),
// and 30 per 5 min per network (one IP cannot spray thousands of different emails).
// Only requests that actually sent an email count: a typo in an address (400) uses no quota.
export const otpLimiter = [
  make("rl:otp-ip:", 5 * 60_000, 30, "Too many OTP requests from this network, please wait a few minutes", {
    skipFailedRequests: true,
  }),
  make("rl:otp-id:", 5 * 60_000, 3, "Too many OTP requests, please wait a few minutes", {
    byIdentity: true,
    skipFailedRequests: true,
  }),
];

// 2FA codes have 6 digits, so each user gets only 8 wrong guesses per 10 minutes
export const twoFALimiter = make("rl:2fa:", 10 * 60_000, 8, "Too many incorrect codes, please try again later", {
  byIdentity: true,
  skipSuccessfulRequests: true,
});