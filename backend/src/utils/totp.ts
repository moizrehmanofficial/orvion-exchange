import { verify } from "otplib";
import { redisClient } from "../config/redis";

// Allow a small clock drift between the server and the user's authenticator app (±60 seconds)
const VERIFY_OPTIONS = { epochTolerance: 60 };

// A used code is remembered slightly longer than its validity window, so it cannot be replayed
const USED_CODE_TTL_SECONDS = 180;

/**
 * Checks a 6-digit authenticator code and makes sure the same code
 * cannot be used twice by the same user.
 */
export const checkTotpCode = async (userId: string, secret: string, code: unknown): Promise<boolean> => {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return false;

  const result = await verify({ token: code, secret, ...VERIFY_OPTIONS });
  if (!result.valid) return false;

  // SET NX succeeds only the first time this code is used for this user
  const firstUse = await redisClient.set(`totp:used:${userId}:${code}`, "1", "EX", USED_CODE_TTL_SECONDS, "NX");
  return firstUse === "OK";
};
