import { Response, NextFunction } from "express";
import { User } from "../models/user.model";
import { AuthRequest } from "./auth.middleware";

// Nobody except the Main Admin can reach this route.
// Sub Admins get 404 (not 403), so they cannot even tell that this
// endpoint exists; the Main Admin's existence stays hidden from them.
export const requireMainAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const user = await User.findById(req.userId);

  if (!user || user.role !== "main_admin") {
    return res.status(404).json({ message: "Not found" });
  }

  next();
};

// Helper for checks inside controllers
export const isMainAdmin = async (userId: string): Promise<boolean> => {
  const user = await User.findById(userId);
  return user?.role === "main_admin";
};