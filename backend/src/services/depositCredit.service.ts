import { Transaction } from "../models/transaction.model";
import { User } from "../models/user.model";
import { runInTransaction } from "../utils/dbTransaction";
import { notify } from "../utils/notify";
import { notifyAdmins } from "../utils/notifyAdmins";
import { emitToUser } from "./socket.service";
import { calculateReferralBonus, MIN_DEPOSIT, roundMoney } from "../utils/feeCalculations";
import { bumpAncestorReferralCounts } from "../utils/levels";
import { HttpError } from "../utils/httpError";

export const isFinalized = (txn: any): boolean => {
  if (txn.status === "approved") return true;
  // creditDeposit always sets a resolution, so a deposit that has one was already credited
  if (txn.resolution) return true;
  if (txn.resolution === "admin_rejected") return true;
  if (txn.status === "rejected" && txn.note?.includes("Cancelled by user")) return true;
  return false;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

interface CreditOptions {
  creditAmount?: number;
  resolution?: "auto" | "admin_full" | "admin_partial";
  resolvedBy?: string;
}

// The only way to credit a deposit (webhook, polling and admin approval all use it).
// Returns true only when a credit actually happened; false if it was already processed.
export const creditDeposit = async (txnId: string, options: CreditOptions = {}): Promise<boolean> => {
  let credited = false;
  let creditedAmount = 0;
  let requestedAmount = 0;
  let userId = "";
  let wasFirstDeposit = false;
  let referrerNotice: { id: any; amount: number; name: string } | null = null;
  let welcomeBonus = 0;
  let userName = "";

  await runInTransaction(async (session) => {
    credited = false;
    referrerNotice = null;
    welcomeBonus = 0;

    const txn = await Transaction.findById(txnId).session(session);
    if (!txn || isFinalized(txn)) return;

    const user = await User.findById(txn.userId).session(session);
    if (!user) throw new HttpError(404, "User not found");

    const creditAmount = round2(options.creditAmount ?? txn.amount);
    if (!(creditAmount > 0) || creditAmount > txn.amount) throw new HttpError(400, "Invalid credit amount");

    requestedAmount = txn.amount;
    if (creditAmount !== txn.amount) {
      txn.requestedAmount = txn.amount;
      txn.amount = creditAmount;
      txn.netAmount = creditAmount;
    }
    txn.status = "approved";
    txn.resolution = options.resolution ?? "auto";
    if (options.resolvedBy) txn.resolvedBy = options.resolvedBy as any;
    txn.note = `${txn.note} | Credited`;
    await txn.save({ session });

    user.fundingBalance = roundMoney((user.fundingBalance || 0) + creditAmount);
    wasFirstDeposit = false;

    // 5% bonus on the first qualifying deposit (minimum $50), whatever the amount
    if (!user.firstDepositBonusGiven && creditAmount >= MIN_DEPOSIT) {
      wasFirstDeposit = true;
      user.firstDepositBonusGiven = true;

      const bonus = round2(calculateReferralBonus(creditAmount));
      welcomeBonus = bonus;
      user.fundingBalance = roundMoney(user.fundingBalance + bonus);
      await Transaction.create(
        [{ userId: user._id, type: "deposit", amount: bonus, fee: 0, netAmount: bonus, status: "completed", toWallet: "funding", note: "Welcome bonus - first deposit" }],
        { session }
      );

      if (user.referredBy) {
        const referrer = await User.findById(user.referredBy).session(session);
        // Admin accounts are outside the referral program: no referral bonus for them
        if (referrer && referrer.role === "user") {
          referrer.fundingBalance = roundMoney((referrer.fundingBalance || 0) + bonus);
          await referrer.save({ session });
          await Transaction.create(
            [{ userId: referrer._id, type: "deposit", amount: bonus, fee: 0, netAmount: bonus, status: "completed", toWallet: "funding", note: `Referral bonus - ${user.fullName}'s first deposit` }],
            { session }
          );
          referrerNotice = { id: referrer._id, amount: bonus, name: user.fullName };
        }
      }
    }

    await user.save({ session });
    credited = true;
    creditedAmount = creditAmount;
    userId = user._id.toString();
    userName = user.fullName;
  });

  if (!credited) return false;

  // Notifications/level updates run AFTER the transaction, so a retry never duplicates them
  if (referrerNotice) {
    const r = referrerNotice as { id: any; amount: number; name: string };
    await notify(r.id, "Referral Bonus", `You earned $${r.amount.toFixed(2)} from ${r.name}'s first deposit`, "referral");
  }
  if (wasFirstDeposit) await bumpAncestorReferralCounts(userId, 1);

  const updated = await User.findById(userId);
  if (updated) {
    emitToUser(userId, "wallet:update", {
      fundingBalance: updated.fundingBalance,
      tradingBalance: updated.tradingBalance,
      pendingVolumeRemaining: updated.pendingVolumeRemaining,
    });
  }

  await notify(
    userId,
    "Deposit Confirmed",
    creditedAmount !== requestedAmount
      ? `Your deposit of $${creditedAmount.toFixed(2)} has been credited (requested $${requestedAmount.toFixed(2)})`
      : `Your deposit of $${creditedAmount.toFixed(2)} has been credited`,
    "deposit"
  );

  if (welcomeBonus > 0) {
    await notify(
      userId,
      "Welcome Bonus",
      `You received a $${welcomeBonus.toFixed(2)} welcome bonus on your first deposit`,
      "deposit"
    );
  }

  // Main Admin only: managers never see deposit amounts. Skipped when an admin approved an
  // underpaid deposit by hand, because the admin already knows about that one.
  if ((options.resolution ?? "auto") === "auto") {
    await notifyAdmins(
      "New Deposit",
      `${userName} deposited $${creditedAmount.toFixed(2)}`,
      "deposit",
      "/admin/deposits",
      { mainAdminOnly: true }
    ).catch((err) => console.error("New deposit admin notification failed:", err));
  }
  return true;
};