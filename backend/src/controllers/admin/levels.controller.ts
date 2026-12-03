import { parsePagination } from "../../utils/searchHelpers";
import { Response } from "express";
import { User } from "../../models/user.model";
import { LevelAchievement } from "../../models/levelAchievement.model";
import { isMainAdmin } from "../../middleware/permissions.middleware";
import { LEVELS } from "../../constants/levels";
import { AuthRequest } from "../../middleware/auth.middleware";

// Managers never see admin accounts, neither the Main Admin nor other Managers (app-wide rule)
const getExcludedUserIds = async (mainAdmin: boolean) => {
  if (mainAdmin) return [];
  const admins = await User.find({ role: { $in: ["main_admin", "sub_admin"] } }).select("_id");
  return admins.map((u) => u._id);
};

export const getLevelCounts = async (req: AuthRequest, res: Response) => {
  const mainAdmin = await isMainAdmin(req.userId!);
  const excluded = await getExcludedUserIds(mainAdmin);

  const match: any = {};
  if (excluded.length) match.userId = { $nin: excluded };

  const counts = await LevelAchievement.aggregate([
    { $match: match },
    { $group: { _id: "$level", count: { $sum: 1 } } },
  ]);
  const countMap = new Map<number, number>(counts.map((c) => [c._id, c.count]));

  res.json(
    LEVELS.filter((l) => l.level >= 1).map((l) => ({
      level: l.level,
      label: l.label,
      min: l.min,
      count: countMap.get(l.level) || 0,
    }))
  );
};

export const getLevelAchievements = async (req: AuthRequest, res: Response) => {
  const level = parseInt(req.params.level as string);
  if (!(level >= 1 && level <= 7)) {
    return res.status(400).json({ message: "Level must be between 1 and 7" });
  }

  const { page = "1", limit = "20" } = req.query;
  const { pageNum, limitNum } = parsePagination(page, limit);

  const mainAdmin = await isMainAdmin(req.userId!);
  const excluded = await getExcludedUserIds(mainAdmin);

  const filter: any = { level };
  if (excluded.length) filter.userId = { $nin: excluded };

  const total = await LevelAchievement.countDocuments(filter);
  const rows = await LevelAchievement.find(filter)
    .sort({ achievedAt: -1 }) // newest first
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum)
    .populate(
      "userId",
      mainAdmin
        ? "uid fullName username email phone level qualifyingReferralCount"
        : "uid email phone level qualifyingReferralCount"
    );

  const items = rows
    .filter((r) => r.userId)
    .map((r) => {
      const u: any = r.userId;
      return {
        _id: r._id,
        achievedAt: r.achievedAt,
        user: {
          _id: u._id,
          uid: u.uid,
          fullName: mainAdmin ? u.fullName : undefined,
          username: mainAdmin ? u.username : undefined,
          email: u.email,
          phone: u.phone,
          level: u.level,
          qualifyingReferralCount: u.qualifyingReferralCount,
        },
      };
    });

  res.json({ items, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
};