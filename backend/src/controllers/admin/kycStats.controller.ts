import { Response } from "express";
import { User } from "../../models/user.model";
import { AuthRequest } from "../../middleware/auth.middleware";

export const getPendingKycCount = async (req: AuthRequest, res: Response) => {
  // Basic is auto-approved now, so only the Advance count matters to admins
  const advance = await User.countDocuments({ advanceVerificationStatus: "pending" });
  res.json({ basic: 0, advance, total: advance });
};