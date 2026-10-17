import { Response, NextFunction } from "express";
import { verifyTwoFAPendingToken } from "../utils/jwt";
import { AuthRequest } from "./auth.middleware";

// Login ka pehla step (password check) successful hone ke baad milne wale
// temporary token ko verify karta hai — normal "protect" middleware se bilkul
// alag secret use karta hai, isliye dono tokens kabhi ek dusre ki jagah use nahi ho sakte
export const requireTwoFAPendingToken = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "2FA verification token required" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = verifyTwoFAPendingToken(token);
    req.userId = decoded.userId;
    next();
  } catch (error) {
    return res.status(401).json({ message: "2FA session expired, please log in again" });
  }
};