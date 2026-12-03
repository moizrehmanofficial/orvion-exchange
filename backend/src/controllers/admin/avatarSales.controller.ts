import { Response } from "express";
import { Transaction } from "../../models/transaction.model";
import { User } from "../../models/user.model";
import { RevenueSettings } from "../../models/revenueSettings.model";
import { isMainAdmin } from "../../middleware/permissions.middleware";
import { logAdminAction } from "../../utils/logAdminAction";
import { getAvatar } from "../../constants/avatars";
import { prefixRegex, containsRegex, toSearchText } from "../../utils/searchHelpers";
import { AuthRequest } from "../../middleware/auth.middleware";

const getAvatarResetAt = async (): Promise<Date> => {
  const settings = await RevenueSettings.findOne();
  return settings?.avatarRevenueResetAt || new Date(0);
};

export const getAvatarSales = async (req: AuthRequest, res: Response) => {
  const { search, page = "1", limit = "20" } = req.query;
  const pageNum = Math.max(1, parseInt(page as string) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit as string) || 20));
  const mainAdmin = await isMainAdmin(req.userId!);
  const resetAt = await getAvatarResetAt();

  // Managers never see purchases by admin accounts, neither the Main Admin nor other Managers (app-wide rule)
  let excluded: any[] = [];
  if (!mainAdmin) {
    excluded = (await User.find({ role: { $in: ["main_admin", "sub_admin"] } }).select("_id")).map((u) => u._id);
  }

  // History list: the full history, not affected by a reset
  const filter: any = { type: "avatar_purchase" };
  if (search) {
    const term = toSearchText(search);
    const matching = await User.find({
      $or: [
        { uid: prefixRegex(term) },
        { username: containsRegex(term) },
        { email: containsRegex(term) },
      ],
    }).select("_id");
    const ids = matching.map((u) => u._id.toString()).filter((id) => !excluded.some((e) => e.toString() === id));
    filter.userId = { $in: ids };
  } else if (excluded.length) {
    filter.userId = { $nin: excluded };
  }

  // Revenue: only purchases after the last reset
  const revenueMatch: any = { type: "avatar_purchase", createdAt: { $gt: resetAt } };
  if (excluded.length) revenueMatch.userId = { $nin: excluded };

  const [total, rows, revenueAgg, tierAgg] = await Promise.all([
    Transaction.countDocuments(filter),
    Transaction.find(filter)
      .populate("userId", "uid username email fullName")
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Transaction.aggregate([
      { $match: revenueMatch },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),
    Transaction.aggregate([
      { $match: revenueMatch },
      { $group: { _id: "$note", total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),
  ]);

  const byTier: Record<string, { count: number; revenue: number }> = {
    premium: { count: 0, revenue: 0 },
    ultra: { count: 0, revenue: 0 },
  };
  tierAgg.forEach((t) => {
    const key = String(t._id || "").replace("Avatar purchase - ", "");
    const tier = getAvatar(key)?.tier;
    if (tier === "premium" || tier === "ultra") {
      byTier[tier].count += t.count;
      byTier[tier].revenue += t.total;
    }
  });

  const purchases = rows
    .filter((r) => r.userId)
    .map((r) => {
      const key = (r.note || "").replace("Avatar purchase - ", "");
      const u: any = r.userId;
      return {
        _id: r._id,
        avatarKey: key,
        tier: getAvatar(key)?.tier || "premium",
        price: r.amount,
        createdAt: r.createdAt,
        user: { uid: u.uid, username: u.username, email: u.email, fullName: u.fullName },
      };
    });

  res.json({
    purchases,
    total,
    page: pageNum,
    totalPages: Math.ceil(total / limitNum),
    // Only the Main Admin sees reset details
    canReset: mainAdmin,
    resetAt: mainAdmin ? resetAt : undefined,
    revenue: {
      total: Math.round((revenueAgg[0]?.total || 0) * 100) / 100,
      count: revenueAgg[0]?.count || 0,
      byTier,
    },
  });
};

// Main Admin only (the route also uses requireMainAdmin). Nothing is deleted;
// only the starting point for counting revenue moves forward.
export const resetAvatarRevenue = async (req: AuthRequest, res: Response) => {
  const now = new Date();

  await RevenueSettings.findOneAndUpdate(
    {},
    { avatarRevenueResetAt: now, avatarRevenueResetBy: req.userId },
    { upsert: true }
  );

  await logAdminAction(req.userId!, "reset_avatar_revenue", undefined, undefined, `Reset at ${now.toISOString()}`);

  res.json({ message: "Avatar revenue counter reset", resetAt: now });
};