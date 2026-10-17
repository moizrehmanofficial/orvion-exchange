import { Response } from "express";
import { User } from "../../models/user.model";
import { AuthRequest } from "../../middleware/auth.middleware";

export const getPendingKycCount = async (req: AuthRequest, res: Response) => {
  // Basic ab auto-approve hoti hai, isliye admin ke liye sirf Advance count maayne rakhta hai
  const advance = await User.countDocuments({ advanceVerificationStatus: "pending" });
  res.json({ basic: 0, advance, total: advance });
};