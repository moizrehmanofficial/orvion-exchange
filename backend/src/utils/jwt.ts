import jwt from "jsonwebtoken";

export const generateAccessToken = (userId: string) => {
  return jwt.sign({ userId }, process.env.JWT_ACCESS_SECRET!, { expiresIn: "15m" });
};

export const generateRefreshToken = (userId: string) => {
  return jwt.sign({ userId }, process.env.JWT_REFRESH_SECRET!, { expiresIn: "30d" });
};

export const verifyAccessToken = (token: string) => {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET!) as { userId: string };
};

export const verifyRefreshToken = (token: string) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET!) as { userId: string };
};

// 2FA ke doosre step ke liye — password sahi hai lekin abhi login complete nahi hua.
// Alag secret aur bohot chhoti expiry (5 min) — ye kabhi normal access token ki jagah
// use nahi ho sakta, sirf /auth/login/2fa-verify endpoint isay accept karta hai.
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