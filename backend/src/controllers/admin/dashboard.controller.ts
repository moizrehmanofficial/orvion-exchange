import { Response } from "express";
import { User } from "../../models/user.model";
import { Transaction } from "../../models/transaction.model";
import { redisClient } from "../../config/redis";
import { RevenueSettings } from "../../models/revenueSettings.model";
import { isMainAdmin } from "../../middleware/permissions.middleware";
import { AuthRequest } from "../../middleware/auth.middleware";

const STATS_CACHE_SECONDS = 30;
const FLOW_CACHE_SECONDS = 60;
const COMPANY_FEE_PERCENT = 0.1;

// Cache version. Every successful admin action (approve, reject, edit) bumps it,
// which makes the old cache stale so the dashboard shows fresh numbers right away.
const DASH_VERSION_KEY = "admin:dash:ver";
const dashVersion = async () => (await redisClient.get(DASH_VERSION_KEY)) || "0";
export const bumpDashboard = () => {
  redisClient.incr(DASH_VERSION_KEY).catch(() => {});
};

// "Today" means the same thing across the whole dashboard: the UTC day (the chart uses it too)
const startOfTodayUTC = () => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
};
const round2 = (n: number) => Math.round(n * 100) / 100;
const money = (agg: any[]) => round2(agg[0]?.total || 0);

// Amount the company received for a deposit: NOWPayments payout + any rest paid straight
// to the company wallet (underpaid deposits approved in full). Same as the Revenue page.
const RECEIVED = { $add: [{ $ifNull: ["$outcomeAmount", "$amount"] }, { $ifNull: ["$receivedOutsideGateway", 0] }] };

const getResetAt = async () => (await RevenueSettings.findOne())?.resetAt || new Date(0);

export const getDashboardStats = async (req: AuthRequest, res: Response) => {
  const mainAdmin = await isMainAdmin(req.userId!);
  const key = `admin:dash:stats:${await dashVersion()}:${mainAdmin ? "main" : "sub"}`;

  const cached = await redisClient.get(key);
  if (cached) return res.json(JSON.parse(cached));

  const today = startOfTodayUTC();
  // Managers count regular users only (same list they see on the Users page)
  const userFilter: any = mainAdmin ? {} : { role: "user" };
  // Withdrawn amounts follow the Revenue reset too: only approvals after it count
  const resetAt = await getResetAt();

  const [totalUsers, newUsersToday, pendingWithdrawals, processedToday, withdrawnAgg, pendingKyc, kycReviewedToday] =
    await Promise.all([
      User.countDocuments(userFilter),
      User.countDocuments({ ...userFilter, createdAt: { $gte: today } }),
      Transaction.countDocuments({ type: "withdrawal", status: "pending" }),
      Transaction.countDocuments({ type: "withdrawal", status: { $in: ["approved", "rejected"] }, updatedAt: { $gte: today } }),
      // netAmount = what was actually sent to the user (after the fee)
      Transaction.aggregate([
        { $match: { type: "withdrawal", status: "approved", updatedAt: { $gte: today, $gt: resetAt } } },
        { $group: { _id: null, total: { $sum: { $ifNull: ["$netAmount", "$amount"] } } } },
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

  // Deposit data is for the Main Admin only (app-wide rule)
  if (mainAdmin) {
    const [byStatus, receivedAgg, underpaid] = await Promise.all([
      // Ring: how many of today's deposits were confirmed
      Transaction.aggregate([
        { $match: { type: "deposit", provider: "nowpayments", createdAt: { $gte: today } } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      // Card: amount confirmed today, calculated exactly like the chart
      Transaction.aggregate([
        {
          $match: {
            type: "deposit",
            provider: "nowpayments",
            status: "approved",
            createdAt: { $gt: resetAt },
            updatedAt: { $gte: today },
          },
        },
        { $group: { _id: null, total: { $sum: RECEIVED } } },
      ]),
      Transaction.countDocuments({ type: "deposit", status: "underpaid" }),
    ]);
    const approved = byStatus.find((s) => s._id === "approved");
    result.deposits = {
      amountToday: money(receivedAgg),
      confirmedToday: approved?.count || 0,
      totalToday: byStatus.reduce((n, s) => n + s.count, 0),
      underpaid,
    };
  }

  await redisClient.set(key, JSON.stringify(result), "EX", STATS_CACHE_SECONDS);
  res.json(result);
};

// Daily deposits and withdrawals (UTC days).
// Main Admin sees the real numbers. Managers see the same formula as their Revenue card:
// amount received (after the gateway fee) minus 10% of the full deposit amount.
// Example: $100 deposit, $0.50 gateway fee -> $100 - $10 - $0.50 = $89.50.
export const getCashflow = async (req: AuthRequest, res: Response) => {
  const mainAdmin = await isMainAdmin(req.userId!);
  const asked = Number(req.query.range);
  const range = [7, 30, 90].includes(asked) ? asked : 30;
  const resetAt = await getResetAt();
  const key = `admin:dash:flow:${await dashVersion()}:${mainAdmin ? "main" : "sub"}:${range}:${resetAt.getTime()}`;

  const cached = await redisClient.get(key);
  if (cached) return res.json(JSON.parse(cached));

  const since = startOfTodayUTC();
  since.setUTCDate(since.getUTCDate() - (range - 1));

  // Deposits: same as the Revenue card (outcomeAmount, and only after the last reset)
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
        total: { $sum: RECEIVED },
        gross: { $sum: "$amount" },
      },
    },
  ]);

  // netAmount = what was actually sent to the user (after the fee).
  // Like deposits, only withdrawals approved after the last Revenue reset count.
  const withdrawalDaily = Transaction.aggregate([
    { $match: { type: "withdrawal", status: "approved", updatedAt: { $gte: since, $gt: resetAt } } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$updatedAt" } },
        total: { $sum: { $ifNull: ["$netAmount", "$amount"] } },
      },
    },
  ]);

  const [dep, wd] = await Promise.all([depositDaily, withdrawalDaily]);
  const dMap = new Map<string, { total: number; gross: number }>(
    dep.map((x: any) => [x._id, { total: x.total, gross: x.gross }])
  );
  const wMap = new Map<string, number>(wd.map((x: any) => [x._id, x.total]));

  const labels: string[] = [];
  const deposits: number[] = [];
  const withdrawals: number[] = [];
  for (let i = 0; i < range; i++) {
    const d = new Date(since);
    d.setUTCDate(since.getUTCDate() + i);
    const k = d.toISOString().slice(0, 10);
    labels.push(k);
    const day = dMap.get(k) || { total: 0, gross: 0 };
    deposits.push(round2(mainAdmin ? day.total : Math.max(0, day.total - day.gross * COMPANY_FEE_PERCENT)));
    withdrawals.push(round2(wMap.get(k) || 0));
  }

  const result = { range, labels, deposits, withdrawals };
  await redisClient.set(key, JSON.stringify(result), "EX", FLOW_CACHE_SECONDS);
  res.json(result);
};