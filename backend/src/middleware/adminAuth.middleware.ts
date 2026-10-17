import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth.middleware";

// protect pehle hi DB se role le chuka hota hai, isliye yahan doosri query nahi.
// Agar kisi route par protect se pehle ye laga ho to userRole undefined hoga aur request reject ho jayegi.
export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.userRole !== "main_admin" && req.userRole !== "sub_admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
};