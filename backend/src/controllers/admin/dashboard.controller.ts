import { Response } from "express";
import { User } from "../../models/user.model";
import { Transaction } from "../../models/transaction.model";
import { redisClient } from "../../config/redis";
import { RevenueSettings } from "../../models/revenueSettings.model";
import { isMainAdmin } from "../../middleware/permissions.middleware";
import { AuthRequest } from "../../middleware/auth.middleware";

const STATS_CACHE_SECONDS = 30;
const FLOW_CACHE_SECONDS = 60;

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
const money = (agg: any[]) => Math.round((agg[0]?.total || 0) * 100) / 100;

export const getDashboardStats = async (req: AuthRequest, res: Response) => {
  const mainAdmin = await isMainAdmin(req.userId!);
  const key = `admin:dash:stats:${mainAdmin ? "main" : "sub"}`;

  const cached = await redisClient.get(key);
  if (cached) return res.json(JSON.parse(cached));

  const today = startOfToday();
  const userFilter: any = mainAdmin ? {} : { role: { $ne: "main_admin" } };

  const [totalUsers, newUsersToday, pendingWithdrawals, processedToday, withdrawnAgg, pendingKyc, kycReviewedToday] =
    await Promise.all([
      User.countDocuments(userFilter),
      User.countDocuments({ ...userFilter, createdAt: { $gte: today } }),
      Transaction.countDocuments({ type: "withdrawal", status: "pending" }),
      Transaction.countDocuments({ type: "withdrawal", status: { $in: ["approved", "rejected"] }, updatedAt: { $gte: today } }),
      Transaction.aggregate([
        { $match: { type: "withdrawal", status: "approved", updatedAt: { $gte: today } } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      User.countDocuments({ advanceVerificationStatus: "pending" }),
      User.countDocuments({ advanceReviewedAt: { $gte: today } }),
    ]);

  const result: any = {
    totalUsers,
    newUsersToday,
    pendingWithdrawals,
    pendingKyc,
    withdrawals: { processedToday, amountToday: money(withdrawnAgg), pending: pendingWithdrawals },
    kyc: { reviewedToday: kycReviewedToday, pending: pendingKyc },
  };

  // Deposits ka data sirf Main Admin ko (poori app ka rule)
  if (mainAdmin) {
    const [byStatus, underpaid] = await Promise.all([
      Transaction.aggregate([
        { $match: { type: "deposit", provider: "nowpayments", createdAt: { $gte: today } } },
        { $group: { _id: "$status", count: { $sum: 1 }, total: { $sum: "$amount" } } },
      ]),
      Transaction.countDocuments({ type: "deposit", status: "underpaid" }),
    ]);
    const approved = byStatus.find((s) => s._id === "approved");
    result.deposits = {
      amountToday: Math.round((approved?.total || 0) * 100) / 100,
      confirmedToday: approved?.count || 0,
      totalToday: byStatus.reduce((n, s) => n + s.count, 0),
      underpaid,
    };
  }

  await redisClient.set(key, JSON.stringify(result), "EX", STATS_CACHE_SECONDS);
  res.json(result);
};

const COMPANY_FEE_PERCENT = 0.1;

// Deposits aur withdrawals ka roz ka hisaab (UTC din).
// Main Admin ko asli numbers, Manager ko company-fee (10%) kata hua deposit.
export const getCashflow = async (req: AuthRequest, res: Response) => {
  const mainAdmin = await isMainAdmin(req.userId!);
  const asked = Number(req.query.range);
  const range = [7, 30, 90].includes(asked) ? asked : 30;
  const settings = await RevenueSettings.findOne();
  const resetAt = settings?.resetAt || new Date(0);
  const key = `admin:dash:flow:${mainAdmin ? "main" : "sub"}:${range}:${resetAt.getTime()}`;

  const cached = await redisClient.get(key);
  if (cached) return res.json(JSON.parse(cached));

  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (range - 1));

  // Deposits: Revenue card jaisa hi (outcomeAmount, aur sirf reset ke baad)
  const depositDaily = Transaction.aggregate([
    {
      $match: {
        type: "deposit",
        provider: "nowpayments",
        status: "approved",
        createdAt: { $gt: resetAt },
        updatedAt: { $gte: since },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$updatedAt" } },
        total: { $sum: { $ifNull: ["$outcomeAmount", "$amount"] } },
      },
    },
  ]);

  const withdrawalDaily = Transaction.aggregate([
    { $match: { type: "withdrawal", status: "approved", updatedAt: { $gte: since } } },
    { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$updatedAt" } }, total: { $sum: "$amount" } } },
  ]);

  const [dep, wd] = await Promise.all([depositDaily, withdrawalDaily]);
  const dMap = new Map<string, number>(dep.map((x: any) => [x._id, x.total]));
  const wMap = new Map<string, number>(wd.map((x: any) => [x._id, x.total]));

  const labels: string[] = [];
  const deposits: number[] = [];
  const withdrawals: number[] = [];
  for (let i = 0; i < range; i++) {
    const d = new Date(since);
    d.setUTCDate(since.getUTCDate() + i);
    const k = d.toISOString().slice(0, 10);
    labels.push(k);
    const dep = dMap.get(k) || 0;
    const shown = mainAdmin ? dep : dep * (1 - COMPANY_FEE_PERCENT);
    deposits.push(Math.round(shown * 100) / 100);
    withdrawals.push(Math.round((wMap.get(k) || 0) * 100) / 100);
  }

  const result = { range, labels, deposits, withdrawals };
  await redisClient.set(key, JSON.stringify(result), "EX", FLOW_CACHE_SECONDS);
  res.json(result);
};