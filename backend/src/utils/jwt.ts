import crypto from "crypto";
import jwt from "jsonwebtoken";

export const generateAccessToken = (userId: string) => {
  return jwt.sign({ userId }, process.env.JWT_ACCESS_SECRET!, { expiresIn: "15m" });
};

// jwtid makes every refresh token unique. Without it, two logins in the same second
// produced the exact same token, so the older device was never logged out.
export const generateRefreshToken = (userId: string) => {
  return jwt.sign({ userId }, process.env.JWT_REFRESH_SECRET!, { expiresIn: "30d", jwtid: crypto.randomUUID() });
};

export const verifyAccessToken = (token: string) => {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET!) as { userId: string; iat: number };
};

export const verifyRefreshToken = (token: string) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET!) as { userId: string };
};

// For the second 2FA step: the password is correct but login is not complete yet.
// Separate secret and a very short expiry (5 min); it can never replace a normal access
// token, and only the /auth/login/2fa-verify endpoint accepts it.
export const generateTwoFAPendingToken = (userId: string) => {
  return jwt.sign({ userId, purpose: "2fa_pending" }, process.env.JWT_2FA_SECRET!, {
    expiresIn: "5m",
  });
};

export const verifyTwoFAPendingToken = (token: string) => {
  const decoded = jwt.verify(token, process.env.JWT_2FA_SECRET!) as {
    userId: string;
    purpose: string;
  };
  if (decoded.purpose !== "2fa_pending") {
    throw new Error("Invalid token purpose");
  }
  return decoded;
};