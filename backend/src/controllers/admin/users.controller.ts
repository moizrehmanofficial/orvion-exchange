import { Response } from "express";
import { User } from "../../models/user.model";
import { Transaction } from "../../models/transaction.model";
import { Order } from "../../models/order.model";
import { logAdminAction } from "../../utils/logAdminAction";
import { isMainAdmin } from "../../middleware/permissions.middleware";
import { prefixRegex, containsRegex, toSearchText } from "../../utils/searchHelpers";
import { isValidSignedAmount } from "../../utils/validation";
import { emitToUser, disconnectUser } from "../../services/socket.service";
import { Session } from "../../models/session.model";
import { AuthRequest } from "../../middleware/auth.middleware";
import { bumpAncestorReferralCounts } from "../../utils/levels";
import { LevelAchievement } from "../../models/levelAchievement.model";
import { WebPushSubscription } from "../../models/webPushSubscription.model";
import { addMoneyStage, PIPELINE } from "../../utils/moneyUpdate";

const USERNAME_REGEX = /^[a-z0-9]{3,20}$/;
const VERIFICATION_STATES = ["none", "pending", "approved", "rejected"];

export const getUsers = async (req: AuthRequest, res: Response) => {
  const { search, page = "1", limit = "20" } = req.query;
  const pageNum = Math.max(1, parseInt(page as string) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit as string) || 20));
  const mainAdmin = await isMainAdmin(req.userId!);

  const filter: any = {};
  // Managers only see regular users: no Main Admin and no other Manager accounts
  if (!mainAdmin) filter.role = "user";

  if (search) {
    const term = toSearchText(search);
    filter.$or = [
      { uid: prefixRegex(term) },
      { fullName: containsRegex(term) },
      { username: containsRegex(term) },
      { email: containsRegex(term) },
      { phone: containsRegex(term) },
      { referralCode: term.toUpperCase() },
    ];
  }

  const total = await User.countDocuments(filter);

  if (mainAdmin) {
    const users = await User.find(filter)
      .select("-password -fundingPassword")
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum);

    const withEarnings = await attachEarnings(users);

    res.json({ view: "full", users: withEarnings, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
    return;
  }

  const users = await User.find(filter)
    .select("uid email phone fundingBalance tradingBalance")
    .sort({ createdAt: -1 })
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum);

  const userIds = users.map((u) => u._id);
  const withdrawalTotals = await Transaction.aggregate([
    { $match: { userId: { $in: userIds }, type: "withdrawal", status: "approved" } },
    { $group: { _id: "$userId", total: { $sum: "$amount" } } },
  ]);
  const totalsMap = new Map(withdrawalTotals.map((w) => [w._id.toString(), w.total]));

  const earningsMap = await getEarningsMap(userIds);

  const usersWithTotals = users.map((u) => ({
    _id: u._id,
    uid: u.uid,
    email: u.email,
    phone: u.phone,
    fundingBalance: u.fundingBalance,
    tradingBalance: u.tradingBalance,
    totalWithdrawal: totalsMap.get(u._id.toString()) || 0,
    tradeEarnings: earningsMap.get(u._id.toString())?.trade || 0,
    referralEarnings: earningsMap.get(u._id.toString())?.referral || 0,
  }));

  res.json({
    view: "readonly",
    users: usersWithTotals,
    total,
    page: pageNum,
    totalPages: Math.ceil(total / limitNum),
  });
};

// Totals each user's trade-signal profit + referral bonus in a single query
const getEarningsMap = async (userIds: any[]) => {
  const [tradeResults, referralResults] = await Promise.all([
    Order.aggregate([
      { $match: { userId: { $in: userIds }, status: "completed" } },
      { $group: { _id: "$userId", total: { $sum: "$profitAmount" } } },
    ]),
    Transaction.aggregate([
      { $match: { userId: { $in: userIds }, type: "deposit", status: "completed", note: { $regex: "^Referral bonus" } } },
      { $group: { _id: "$userId", total: { $sum: "$amount" } } },
    ]),
  ]);

  const map = new Map<string, { trade: number; referral: number }>();
  tradeResults.forEach((r) => {
    map.set(r._id.toString(), { trade: r.total, referral: 0 });
  });
  referralResults.forEach((r) => {
    const key = r._id.toString();
    const existing = map.get(key) || { trade: 0, referral: 0 };
    map.set(key, { ...existing, referral: r.total });
  });
  return map;
};

const attachEarnings = async (users: any[]) => {
  const userIds = users.map((u) => u._id);
  const earningsMap = await getEarningsMap(userIds);
  return users.map((u) => ({
    ...u.toObject(),
    tradeEarnings: earningsMap.get(u._id.toString())?.trade || 0,
    referralEarnings: earningsMap.get(u._id.toString())?.referral || 0,
  }));
};

export const getUserDetail = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const user = await User.findById(id).select("-password -fundingPassword");
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user);
};

export const toggleBan = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const user = await User.findById(id);
  if (!user) return res.status(404).json({ message: "User not found" });

  if (id === req.userId) {
    return res.status(400).json({ message: "You cannot ban your own account" });
  }

  const nowBanned = !user.isBanned;
  await User.updateOne({ _id: user._id }, { $set: { isBanned: nowBanned } });

  // End the refresh session as soon as the user is banned
  if (nowBanned) {
    await Session.deleteMany({ userId: user._id });
    disconnectUser(id);
  }

  await logAdminAction(req.userId!, nowBanned ? "ban_user" : "unban_user", "User", id);

  res.json({ message: nowBanned ? "User banned" : "User unbanned" });
};

export const adjustBalance = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const { wallet, amount, note } = req.body;

  if (!["funding", "trading"].includes(wallet) || !isValidSignedAmount(amount)) {
    return res.status(400).json({ message: "A valid wallet and a non-zero amount (max 2 decimals) are required" });
  }

  const field = wallet === "funding" ? "fundingBalance" : "tradingBalance";

  // $inc is atomic: no update is lost even alongside a deposit, withdrawal or trade profit.
  // When subtracting, the filter makes sure the balance never goes below zero.
  const filter: any = { _id: id };
  if (amount < 0) filter[field] = { $gte: -amount };

  const updated = await User.findOneAndUpdate(filter, [addMoneyStage(field, amount)], {
    returnDocument: "after",
    ...PIPELINE,
  }).select(
    "fundingBalance tradingBalance pendingVolumeRemaining"
  );

  if (!updated) {
    const exists = await User.exists({ _id: id });
    return res
      .status(exists ? 400 : 404)
      .json({ message: exists ? "Balance cannot go below zero" : "User not found" });
  }

  await logAdminAction(
    req.userId!,
    "manual_balance_adjustment",
    "User",
    id,
    `${wallet} wallet: ${amount > 0 ? "+" : ""}${amount}${note ? ` — Reason: ${note}` : " — no reason given"}`
  );

  emitToUser(id, "wallet:update", {
    fundingBalance: updated.fundingBalance,
    tradingBalance: updated.tradingBalance,
    pendingVolumeRemaining: updated.pendingVolumeRemaining,
  });

  res.json({
    message: "Balance adjusted",
    fundingBalance: updated.fundingBalance,
    tradingBalance: updated.tradingBalance,
  });
};

export const updateUser = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const {
    fullName,
    username,
    email,
    phone,
    basicVerificationStatus,
    advanceVerificationStatus,
    role,
    isBanned,
  } = req.body;

  const user = await User.findById(id);
  if (!user) return res.status(404).json({ message: "User not found" });

  if (fullName !== undefined && (typeof fullName !== "string" || !fullName.trim() || fullName.length > 100)) {
    return res.status(400).json({ message: "Invalid full name" });
  }
  if (phone !== undefined && (typeof phone !== "string" || phone.length > 30)) {
    return res.status(400).json({ message: "Invalid phone number" });
  }
  if (typeof username === "string" && username.length > 50) {
    return res.status(400).json({ message: "Invalid username" });
  }
  if (email !== undefined && (typeof email !== "string" || email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
    return res.status(400).json({ message: "Invalid email" });
  }
  if (username !== undefined && typeof username !== "string") {
    return res.status(400).json({ message: "Invalid username" });
  }
  if (isBanned !== undefined && typeof isBanned !== "boolean") {
    return res.status(400).json({ message: "isBanned must be true or false" });
  }
  // An admin cannot demote themselves and leave the system without an admin
  if (id === req.userId && role !== undefined && role !== user.role) {
    return res.status(400).json({ message: "You cannot change your own role" });
  }

  const changes: string[] = [];

  if (fullName !== undefined && fullName !== user.fullName) {
    changes.push(`fullName: "${user.fullName}" → "${fullName}"`);
    user.fullName = fullName;
  }

  if (username !== undefined && username !== user.username) {
    const cleaned = username.toLowerCase().trim();
    if (!USERNAME_REGEX.test(cleaned)) {
      return res.status(400).json({
        message: "Username must be 3-20 characters, lowercase letters and numbers only",
      });
    }
    const existing = await User.findOne({ username: cleaned, _id: { $ne: id } });
    if (existing) return res.status(400).json({ message: "Username is already taken" });
    changes.push(`username: "${user.username}" → "${cleaned}"`);
    user.username = cleaned;
  }

  if (email !== undefined && email !== user.email) {
    const cleaned = email.toLowerCase().trim();
    const existing = await User.findOne({ email: cleaned, _id: { $ne: id } });
    if (existing) return res.status(400).json({ message: "Email is already in use" });
    changes.push(`email: "${user.email}" → "${cleaned}"`);
    user.email = cleaned;
  }

  if (phone !== undefined && phone !== user.phone) {
    changes.push(`phone updated`);
    user.phone = phone;
  }

  if (basicVerificationStatus !== undefined && basicVerificationStatus !== user.basicVerificationStatus) {
    if (!VERIFICATION_STATES.includes(basicVerificationStatus)) {
      return res.status(400).json({ message: "Invalid basic verification status" });
    }
    changes.push(`basicVerification: "${user.basicVerificationStatus}" → "${basicVerificationStatus}"`);
    user.basicVerificationStatus = basicVerificationStatus;
    user.basicReviewedAt = new Date();
  }

  if (advanceVerificationStatus !== undefined && advanceVerificationStatus !== user.advanceVerificationStatus) {
    if (!VERIFICATION_STATES.includes(advanceVerificationStatus)) {
      return res.status(400).json({ message: "Invalid advance verification status" });
    }
    changes.push(`advanceVerification: "${user.advanceVerificationStatus}" → "${advanceVerificationStatus}"`);
    user.advanceVerificationStatus = advanceVerificationStatus;
    user.advanceReviewedAt = new Date();
  }

  if (isBanned !== undefined && isBanned !== user.isBanned) {
    changes.push(`isBanned: ${user.isBanned} → ${isBanned}`);
    user.isBanned = isBanned;
  }

  if (role !== undefined && role !== user.role) {
    if (!["user", "sub_admin", "main_admin"].includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }
    changes.push(`role: "${user.role}" → "${role}"`);
    user.role = role;
  }

  await user.save();
  // If banned or the role changed, end the old session so they log in again with the new rights
  if (user.isBanned || changes.some((c) => c.startsWith("role:"))) {
    await Session.deleteMany({ userId: user._id });
    disconnectUser(id);
  }

  if (changes.length > 0) {
    await logAdminAction(req.userId!, "update_user", "User", id, changes.join("; "));
  }

  const updated = await User.findById(id).select("-password -fundingPassword");
  res.json({ message: "User updated", user: updated });
};

export const resetFundingPassword = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;

  const user = await User.findById(id);
  if (!user) return res.status(404).json({ message: "User not found" });

  user.fundingPassword = undefined;
  user.fundingPasswordSetAt = undefined;
  user.fundingPasswordFailedAttempts = 0;
  user.fundingPasswordLockedUntil = undefined;
  await user.save();

  await logAdminAction(req.userId!, "reset_funding_password", "User", id);

  res.json({ message: "Funding password reset. User will need to set a new one." });
};

export const deleteUser = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;

  const user = await User.findById(id);
  if (!user) return res.status(404).json({ message: "User not found" });

  if (user.role === "main_admin" || user.role === "sub_admin") {
    return res.status(400).json({ message: "Cannot delete an admin account from this screen" });
  }

  // The balance is forfeited (it stays with the company). It is written to the log for auditing.
  const forfeitedFunding = user.fundingBalance || 0;
  const forfeitedTrading = user.tradingBalance || 0;

  // Close this user's pending withdrawals / underpaid deposits, otherwise an admin could
  // approve one by mistake and send a payout. No refund (the funds are forfeited).
  await Transaction.updateMany(
    { userId: id, status: { $in: ["pending", "underpaid"] } },
    { $set: { status: "rejected", resolution: "admin_rejected", resolvedBy: req.userId } }
  );

  // Cancel this user's active trades, otherwise the maintenance sweep keeps picking them up every minute
  await Order.updateMany({ userId: id, status: "active" }, { $set: { status: "cancelled", closedAt: new Date() } });

  // Make sure this user's referrals no longer point to a deleted referredBy ID
  await User.updateMany({ referredBy: id }, { $unset: { referredBy: 1 } });

  // First decrease the ancestors' counts (the user must still exist in the database), then delete
  if (user.firstDepositBonusGiven) {
    await bumpAncestorReferralCounts(id, -1);
  }

  await Promise.all([
    LevelAchievement.deleteMany({ userId: id }),
    Session.deleteMany({ userId: id }),
    WebPushSubscription.deleteMany({ userId: id }),
  ]);
  await User.findByIdAndDelete(id);
  disconnectUser(id);

  await logAdminAction(
    req.userId!,
    "delete_user",
    "User",
    id,
    `${user.fullName} (${user.email}) | forfeited funding $${forfeitedFunding.toFixed(2)}, trading $${forfeitedTrading.toFixed(2)}`
  );

  res.json({ message: "User deleted" });
};