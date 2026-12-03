import { Response } from "express";
import bcrypt from "bcryptjs";
import { User } from "../models/user.model";
import { Transaction } from "../models/transaction.model";
import { WithdrawalAddress } from "../models/withdrawalAddress.model";
import { runInTransaction } from "../utils/dbTransaction";
import { calculateWithdrawalFee, MIN_WITHDRAWAL } from "../utils/feeCalculations";
import { isValidAmount } from "../utils/validation";
import { HttpError } from "../utils/httpError";
import { notifyAdmins } from "../utils/notifyAdmins";
import { emitToUser } from "../services/socket.service";
import { captureError } from "../config/sentry";
import { checkTotpCode } from "../utils/totp";
import { decryptSecret } from "../utils/secretBox";
import { addMoneyStage, PIPELINE } from "../utils/moneyUpdate";
import { AuthRequest } from "../middleware/auth.middleware";

const MAX_FUNDING_PASSWORD_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 30;

export const submitWithdrawal = async (req: AuthRequest, res: Response) => {
  const { amount, withdrawalAddressId, fundingPassword, twoFACode } = req.body;

  if (!isValidAmount(amount) || amount < MIN_WITHDRAWAL) {
    return res.status(400).json({ message: `Minimum withdrawal is $${MIN_WITHDRAWAL}` });
  }
  if (typeof withdrawalAddressId !== "string" || typeof fundingPassword !== "string" || !fundingPassword) {
    return res.status(400).json({ message: "withdrawalAddressId and fundingPassword are required" });
  }

  const user = await User.findById(req.userId).select("+fundingPassword +twoFASecret");
  if (!user) return res.status(404).json({ message: "User not found" });
  if (user.isBanned) return res.status(403).json({ message: "Your account is suspended" });

  // After a password reset or funding password change, withdrawals pause for 24 hours.
  // This protects the user if someone else took over their email or account.
  if (user.withdrawalsLockedUntil && user.withdrawalsLockedUntil > new Date()) {
    return res.status(403).json({
      message: `For your security, withdrawals are paused until ${user.withdrawalsLockedUntil.toUTCString()} after a recent password change.`,
    });
  }

  if (user.basicVerificationStatus !== "approved" || user.advanceVerificationStatus !== "approved") {
    return res.status(400).json({ message: "Both Basic and Advance verification must be approved before withdrawing" });
  }

  if (!user.fundingPassword) {
    return res.status(400).json({ message: "Please set your funding password first" });
  }

  if (user.fundingPasswordLockedUntil && user.fundingPasswordLockedUntil > new Date()) {
    return res.status(403).json({
      message: `Too many failed attempts. Try again in ${LOCKOUT_MINUTES} minutes.`,
    });
  }

  // The attempt is reserved atomically first, then compared. Otherwise 100 parallel requests
  // could check all their guesses before the lock kicks in.
  const reserved = await User.findByIdAndUpdate(
    user._id,
    { $inc: { fundingPasswordFailedAttempts: 1 } },
    { returnDocument: "after" }
  ).select("fundingPasswordFailedAttempts");
  const attempts = reserved?.fundingPasswordFailedAttempts || 0;

  const lockAccount = async () => {
    await User.findByIdAndUpdate(user._id, {
      fundingPasswordLockedUntil: new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000),
      fundingPasswordFailedAttempts: 0,
    });
    return res.status(403).json({
      message: `Too many failed attempts. Locked for ${LOCKOUT_MINUTES} minutes.`,
    });
  };

  if (attempts > MAX_FUNDING_PASSWORD_ATTEMPTS) return lockAccount();

  const isPasswordCorrect = await bcrypt.compare(fundingPassword, user.fundingPassword);
  if (!isPasswordCorrect) {
    if (attempts >= MAX_FUNDING_PASSWORD_ATTEMPTS) return lockAccount();
    return res.status(400).json({ message: "Incorrect funding password" });
  }

  await User.findByIdAndUpdate(user._id, { fundingPasswordFailedAttempts: 0 });

  // Users who turned on 2FA must also confirm every withdrawal with their authenticator code
  if (user.isTwoFAEnabled && user.twoFASecret) {
    const codeOk = await checkTotpCode(user._id.toString(), decryptSecret(user.twoFASecret), twoFACode);
    if (!codeOk) return res.status(400).json({ message: "Invalid or already used 2FA code" });
  }

  const address = await WithdrawalAddress.findOne({
    _id: withdrawalAddressId,
    userId: req.userId,
    status: "active",
  });
  if (!address) return res.status(400).json({ message: "Address not found or not active" });

  if (address.usableAfter > new Date()) {
    return res.status(400).json({
      message: "This address is still in its 24-hour cooldown period, please try again later",
    });
  }

  const { fee, netAmount } = calculateWithdrawalFee(amount);

  const { transaction, balances } = await runInTransaction(async (session) => {
    // Atomic: no update at all if the balance is too low or the user got banned
    const updated = await User.findOneAndUpdate(
      { _id: req.userId, isBanned: false, fundingBalance: { $gte: amount } },
      [addMoneyStage("fundingBalance", -amount)],
      { returnDocument: "after", session, ...PIPELINE }
    ).select("fundingBalance tradingBalance pendingVolumeRemaining");

    if (!updated) throw new HttpError(400, "Insufficient funding balance");

    const [txn] = await Transaction.create(
      [
        {
          userId: updated._id,
          type: "withdrawal",
          amount,
          fee,
          netAmount,
          status: "pending",
          fromWallet: "funding",
          note: `To ${address.network}: ${address.address}`,
        },
      ],
      { session }
    );

    return {
      transaction: txn,
      balances: {
        fundingBalance: updated.fundingBalance,
        tradingBalance: updated.tradingBalance,
        pendingVolumeRemaining: updated.pendingVolumeRemaining,
      },
    };
  });

  emitToUser(req.userId!, "wallet:update", balances);

  // The money is already deducted and the withdrawal exists. If the notification fails, do not
  // show the user an error, or they will submit again and create a double withdrawal.
  try {
    await notifyAdmins(
      "New Withdrawal Request",
      `${user.fullName} requested $${amount.toFixed(2)}`,
      "withdrawal",
      "/admin/withdrawals"
    );
  } catch (err) {
    console.error("Admin notification failed for withdrawal", transaction._id, err);
    captureError(err, { context: "withdrawal-notify", transactionId: transaction._id.toString() });
  }

  res.json({ message: "Withdrawal request submitted, awaiting admin approval", transaction });
};

export const getMyWithdrawals = async (req: AuthRequest, res: Response) => {
  const withdrawals = await Transaction.find({ userId: req.userId, type: "withdrawal" })
    .sort({ createdAt: -1 })
    .limit(100);
  res.json(withdrawals);
};