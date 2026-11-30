import { Response, NextFunction } from "express";
import { verifyTwoFAPendingToken } from "../utils/jwt";
import { AuthRequest } from "./auth.middleware";

// Verifies the temporary token issued after the first login step (password check)
// succeeds. It uses a completely different secret from the normal "protect"
// middleware, so the two tokens can never be used in place of each other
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