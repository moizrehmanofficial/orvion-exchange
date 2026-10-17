import { Response, NextFunction } from "express";
import { User } from "../models/user.model";
import { AuthRequest } from "./auth.middleware";

// Main Admin ke elawa koi bhi is route tak nahi pahunch sakta.
// Sub Admins ko 404 dete hain (403 nahi) — taake unhe ye bhi na pata chale ke
// ye endpoint exist bhi karta hai; Main Admin ka wujood unse chhupa rehta hai.
export const requireMainAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const user = await User.findById(req.userId);

  if (!user || user.role !== "main_admin") {
    return res.status(404).json({ message: "Not found" });
  }

  next();
};

// Helper — controllers ke andar check karne ke liye
export const isMainAdmin = async (userId: string): Promise<boolean> => {
  const user = await User.findById(userId);
  return user?.role === "main_admin";
};