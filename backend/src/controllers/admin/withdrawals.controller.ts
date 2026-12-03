import { Response } from "express";
import { Transaction } from "../../models/transaction.model";
import { User } from "../../models/user.model";
import { runInTransaction } from "../../utils/dbTransaction";
import { logAdminAction } from "../../utils/logAdminAction";
import { notify } from "../../utils/notify";
import { emitToUser } from "../../services/socket.service";
import { prefixRegex, containsRegex, toSearchText } from "../../utils/searchHelpers";
import { HttpError } from "../../utils/httpError";
import { addMoneyStage, PIPELINE } from "../../utils/moneyUpdate";
import { AuthRequest } from "../../middleware/auth.middleware";

const buildUserFilter = async (value: unknown) => {
  const search = toSearchText(value);
  const matchingUsers = await User.find({
    $or: [
      { uid: prefixRegex(search) },
      { fullName: containsRegex(search) },
      { username: containsRegex(search) },
      { email: containsRegex(search) },
      { phone: containsRegex(search) },
    ],
  }).select("_id");

  return matchingUsers.map((u) => u._id);
};

export const getPendingWithdrawals = async (req: AuthRequest, res: Response) => {
  const { search } = req.query;

  const filter: any = { type: "withdrawal", status: "pending" };

  if (search) {
    filter.userId = { $in: await buildUserFilter(search as string) };
  }

  const withdrawals = await Transaction.find(filter)
    .populate("userId", "uid fullName username email phone")
    .sort({ createdAt: 1 });

  res.json(withdrawals);
};

// NEW: poori history (Main Admin only) — har status, paginated
export const getWithdrawalHistory = async (req: AuthRequest, res: Response) => {
  const { search, page = "1", limit = "20" } = req.query;
  const pageNum = Math.max(1, parseInt(page as string) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit as string) || 20));

  const filter: any = { type: "withdrawal" };

  if (search) {
    filter.userId = { $in: await buildUserFilter(search as string) };
  }

  const total = await Transaction.countDocuments(filter);
  const withdrawals = await Transaction.find(filter)
    .populate("userId", "uid fullName username email phone")
    .sort({ createdAt: -1 })
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum);

  res.json({ withdrawals, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
};

export const approveWithdrawal = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;

  // Atomic: only the request that moves the status from "pending" to "approved" wins.
  // Any other request gets null, and in a race with reject only one can win.
  const txn = await Transaction.findOneAndUpdate(
    { _id: id, type: "withdrawal", status: "pending" },
    { status: "approved", resolvedBy: req.userId },
    { returnDocument: "after" }
  );
  if (!txn) {
    return res.status(409).json({ message: "Withdrawal not found or already processed" });
  }

  await logAdminAction(req.userId!, "approve_withdrawal", "Transaction", id);

  emitToUser(txn.userId.toString(), "withdrawal:update", { transactionId: id, status: "approved" });

  await notify(
    txn.userId,
    "Withdrawal Approved",
    `Your withdrawal of $${txn.amount.toFixed(2)} has been approved and sent`,
    "withdrawal"
  );

  res.json({ message: "Withdrawal approved" });
};

export const rejectWithdrawal = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const rawReason = req.body?.reason;
  const reason = typeof rawReason === "string" ? rawReason.trim().slice(0, 200) : "";

  let refundedUser: any = null;

  await runInTransaction(async (session) => {
    // Atomic: only a pending withdrawal can be rejected. In a race with approve only one wins.
    const existing = await Transaction.findOne({ _id: id, type: "withdrawal", status: "pending" }).session(session);
    if (!existing) throw new HttpError(409, "Withdrawal not found or already processed");

    const txn = await Transaction.findOneAndUpdate(
      { _id: id, type: "withdrawal", status: "pending" },
      { $set: { status: "rejected", resolvedBy: req.userId, note: `${existing.note || ""} | Rejected: ${reason || "No reason given"}` } },
      { returnDocument: "after", session }
    );
    if (!txn) throw new HttpError(409, "Withdrawal not found or already processed");

    // $inc is atomic: no other balance update is lost alongside the refund
    const user = await User.findByIdAndUpdate(
      txn.userId,
      [addMoneyStage("fundingBalance", txn.amount)],
      { returnDocument: "after", session, ...PIPELINE }
    ).select("fundingBalance tradingBalance pendingVolumeRemaining");
    if (!user) throw new HttpError(404, "User not found");

    refundedUser = user;
  });

  await logAdminAction(req.userId!, "reject_withdrawal", "Transaction", id, reason);

  if (refundedUser) {
    emitToUser(refundedUser._id.toString(), "wallet:update", {
      fundingBalance: refundedUser.fundingBalance,
      tradingBalance: refundedUser.tradingBalance,
      pendingVolumeRemaining: refundedUser.pendingVolumeRemaining,
    });
    emitToUser(refundedUser._id.toString(), "withdrawal:update", { transactionId: id, status: "rejected" });
  }

  await notify(
    refundedUser?._id,
    "Withdrawal Rejected",
    `Your withdrawal was rejected: ${reason || "No reason given"}. The amount has been refunded to your Funding Wallet.`,
    "withdrawal"
  );

  res.json({ message: "Withdrawal rejected, amount refunded" });
};