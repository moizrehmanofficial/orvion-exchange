import { Response } from "express";
import mongoose from "mongoose";
import { User } from "../models/user.model";
import { Transaction } from "../models/transaction.model";
import { getLevelForCount } from "../constants/levels";
import { AuthRequest } from "../middleware/auth.middleware";

export const getMyReferralInfo = async (req: AuthRequest, res: Response) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ message: "User not found" });

  const directReferrals = await User.find({ referredBy: req.userId, firstDepositBonusGiven: true })
    .select("fullName username basicVerificationStatus createdAt")
    .sort({ createdAt: -1 });

  const earningsResult = await Transaction.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(req.userId), type: "deposit", status: "completed", note: { $regex: "^Referral bonus" } } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);

  const currentLevel = getLevelForCount(user.qualifyingReferralCount || 0);
  const nextLevel = getLevelForCount(currentLevel.max + 1);

  res.json({
    referralCode: user.referralCode,
    directReferralCount: directReferrals.length,
    totalTeamSize: user.qualifyingReferralCount || 0,
    totalReferralEarnings: earningsResult[0]?.total || 0,
    level: user.level || 0,
    levelLabel: currentLevel.label,
    nextLevelLabel: currentLevel.level < 7 ? nextLevel.label : null,
    referralsToNextLevel: currentLevel.level < 7 ? Math.max(0, nextLevel.min - (user.qualifyingReferralCount || 0)) : 0,
    directReferrals,
  });
};