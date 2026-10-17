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
  try {
    userId = verifyAccessToken(authHeader.split(" ")[1]).userId;
  } catch {
    return res.status(401).json({ message: "Token is invalid or expired" });
  }

  // Token valid hone ka matlab ye nahi ke user ab bhi allowed hai.
  // Ban ya delete ke baad bhi token 15 minute zinda rehta tha.
  const user = await User.findById(userId).select("role isBanned").lean();
  if (!user || user.isBanned) {
    return res.status(401).json({ message: "Session invalid, please log in again" });
  }

  req.userId = userId;
  req.userRole = user.role;
  next();
};