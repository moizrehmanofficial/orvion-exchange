import crypto from "crypto";
import { redisClient } from "../config/redis";

const OTP_TTL_SECONDS = 10 * 60;
const MAX_ATTEMPTS_PER_OTP = 5;
// Ek identifier ke liye ek ghante mein kul galat guesses, chahe kitne bhi naye OTP mangwa lo
const MAX_FAILS_PER_HOUR = 15;
const FAIL_WINDOW_SECONDS = 60 * 60;

const norm = (identifier: string) => identifier.trim().toLowerCase();
const otpKey = (purpose: string, id: string) => `otp:${purpose}:${norm(id)}`;
const attemptsKey = (purpose: string, id: string) => `otp_attempts:${purpose}:${norm(id)}`;
const failsKey = (purpose: string, id: string) => `otp_fails:${purpose}:${norm(id)}`;

export const generateOtp = (): string => crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");

// incr ke baad TTL na lage (process beech mein mar jaye) to counter hamesha ke liye atak sakta hai.
// Is liye TTL khud check karke lagate hain.
const incrWithTtl = async (key: string, ttlSeconds: number): Promise<number> => {
  const value = await redisClient.incr(key);
  if ((await redisClient.ttl(key)) < 0) await redisClient.expire(key, ttlSeconds);
  return value;
};

export const saveOtp = async (purpose: string, identifier: string, otp: string): Promise<void> => {
  await redisClient.set(otpKey(purpose, identifier), otp, "EX", OTP_TTL_SECONDS);
  // Sirf is OTP ka counter reset hota hai. Ghante wala failsKey jaan-boojh kar reset nahi hota.
  await redisClient.del(attemptsKey(purpose, identifier));
};

export const verifyOtp = async (purpose: string, identifier: string, otp: unknown): Promise<boolean> => {
  const fKey = failsKey(purpose, identifier);

  // Ghante ka cap poora ho chuka to sahi code bhi qabool nahi
  const fails = Number(await redisClient.get(fKey)) || 0;
  if (fails >= MAX_FAILS_PER_HOUR) return false;

  const attempts = await incrWithTtl(attemptsKey(purpose, identifier), OTP_TTL_SECONDS);
  if (attempts > MAX_ATTEMPTS_PER_OTP) {
    await redisClient.del(otpKey(purpose, identifier));
    return false;
  }

  const stored = await redisClient.get(otpKey(purpose, identifier));
  let ok = false;
  if (stored && typeof otp === "string") {
    const a = Buffer.from(stored);
    const b = Buffer.from(otp);
    ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  if (ok) {
    await redisClient.del(otpKey(purpose, identifier), attemptsKey(purpose, identifier));
    return true;
  }

  await incrWithTtl(fKey, FAIL_WINDOW_SECONDS);
  return false;
};