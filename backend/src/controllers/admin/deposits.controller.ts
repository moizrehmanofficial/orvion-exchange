import { Response } from "express";
import { Transaction } from "../../models/transaction.model";
import { User } from "../../models/user.model";
import { notify } from "../../utils/notify";
import { logAdminAction } from "../../utils/logAdminAction";
import { creditDeposit } from "../../services/depositCredit.service";
import { prefixRegex, containsRegex, toSearchText, parsePagination } from "../../utils/searchHelpers";
import { AuthRequest } from "../../middleware/auth.middleware";

export const getDepositHistory = async (req: AuthRequest, res: Response) => {
  const { search, page = "1", limit = "20" } = req.query;
  const { pageNum, limitNum } = parsePagination(page, limit);

  const filter: any = { type: "deposit" };

  if (search) {
    const term = toSearchText(search);
    const matchingUsers = await User.find({
      $or: [
        { uid: prefixRegex(term) },
        { fullName: containsRegex(term) },
        { username: containsRegex(term) },
        { email: containsRegex(term) },
        { phone: containsRegex(term) },
      ],
    }).select("_id");
    filter.userId = { $in: matchingUsers.map((u) => u._id) };
  }

  const total = await Transaction.countDocuments(filter);
  const deposits = await Transaction.find(filter)
    .populate("userId", "uid fullName username email phone")
    .sort({ createdAt: -1 })
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum);

  res.json({ deposits, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
};

export const getUnderpaidDeposits = async (req: AuthRequest, res: Response) => {
  const deposits = await Transaction.find({ type: "deposit", status: "underpaid" })
    .populate("userId", "uid fullName username email phone")
    .sort({ updatedAt: 1 });
  res.json(deposits);
};

export const approveUnderpaidDeposit = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const { mode, amount } = req.body;

  const txn = await Transaction.findById(id);
  if (!txn || txn.type !== "deposit" || txn.status !== "underpaid") {
    return res.status(400).json({ message: "Deposit not found or not awaiting review" });
  }

  let creditAmount: number;
  if (mode === "full") {
    creditAmount = txn.amount;
  } else if (mode === "partial") {
    creditAmount = Math.round(Number(amount) * 100) / 100;
    if (!(creditAmount > 0) || creditAmount >= txn.amount) {
      return res.status(400).json({ message: "Partial amount must be more than 0 and less than the requested amount" });
    }
  } else {
    return res.status(400).json({ message: "mode must be 'full' or 'partial'" });
  }

  const requested = txn.amount;
  const credited = await creditDeposit(id, {
    creditAmount,
    resolution: mode === "full" ? "admin_full" : "admin_partial",
    resolvedBy: req.userId,
  });

  if (!credited) return res.status(409).json({ message: "This deposit was already processed" });

  // Full approval means the admin received the missing part outside NOWPayments (straight to the
  // company wallet). Record it, so revenue counts it as received instead of as a gateway cost.
  // Counted as the same share of the deposit amount that was missing (payAmount also includes
  // the network fee estimate, which is not owed on money sent straight to the company wallet).
  // Example: $100 deposit, 101 USDT to pay, 50.5 USDT came through NOWPayments -> $50 outside.
  let outside = 0;
  if (mode === "full" && txn.payAmount && txn.payAmount > 0) {
    const missingShare = Math.max(0, (txn.payAmount - (txn.actuallyPaid ?? 0)) / txn.payAmount);
    outside = Math.min(requested, Math.round(requested * missingShare * 100) / 100);
    if (outside > 0) await Transaction.updateOne({ _id: id }, { $set: { receivedOutsideGateway: outside } });
  }

  await logAdminAction(
    req.userId!,
    mode === "full" ? "approve_underpaid_full" : "approve_underpaid_partial",
    "Transaction",
    id,
    `Requested $${requested}, credited $${creditAmount}` + (outside > 0 ? `, $${outside} received outside NOWPayments` : "")
  );

  res.json({ message: mode === "full" ? "Deposit approved in full" : "Deposit approved partially" });
};

export const rejectUnderpaidDeposit = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const rawReason = req.body?.reason;
  const reason = typeof rawReason === "string" ? rawReason.trim().slice(0, 200) : "";

  const existing = await Transaction.findById(id);
  if (!existing || existing.type !== "deposit" || existing.status !== "underpaid") {
    return res.status(400).json({ message: "Deposit not found or not awaiting review" });
  }

  const txn = await Transaction.findOneAndUpdate(
    { _id: id, status: "underpaid" },
    {
      status: "rejected",
      resolution: "admin_rejected",
      resolvedBy: req.userId,
      note: `${existing.note} | Rejected by admin: ${reason || "No reason given"}`,
    },
    { returnDocument: "after" }
  );
  if (!txn) return res.status(409).json({ message: "This deposit was already processed" });

  await logAdminAction(req.userId!, "reject_underpaid_deposit", "Transaction", id, reason);
  await notify(
    txn.userId,
    "Deposit Rejected",
    `Your deposit could not be credited: ${reason || "No reason given"}. Please contact support about the funds you sent.`,
    "deposit"
  );

  res.json({ message: "Deposit rejected" });
};