import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth.middleware";

// protect has already loaded the role from the database, so no second query here.
// If this runs on a route before protect, userRole is undefined and the request is rejected.
export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.userRole !== "main_admin" && req.userRole !== "sub_admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
};