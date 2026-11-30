import { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../utils/jwt";
import { User } from "../models/user.model";
import { UploadedFile } from "../types/upload.types";

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: "user" | "sub_admin" | "main_admin";
  files?: { [fieldname: string]: UploadedFile[] };
}

export const protect = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Login required" });
  }

  let userId: string;
  let issuedAt: number;
  try {
    const decoded = verifyAccessToken(authHeader.split(" ")[1]);
    userId = decoded.userId;
    issuedAt = decoded.iat;
  } catch {
    return res.status(401).json({ message: "Token is invalid or expired" });
  }

  // A valid token does not mean the user is still allowed.
  // Before this check, a token stayed alive for 15 minutes even after a ban or delete.
  const user = await User.findById(userId).select("role isBanned passwordChangedAt").lean();
  if (!user || user.isBanned) {
    return res.status(401).json({ message: "Session invalid, please log in again" });
  }

  // A token issued before the last password change/reset is no longer accepted
  if (user.passwordChangedAt && issuedAt < Math.floor(new Date(user.passwordChangedAt).getTime() / 1000)) {
    return res.status(401).json({ message: "Session invalid, please log in again" });
  }

  req.userId = userId;
  req.userRole = user.role;
  next();
};