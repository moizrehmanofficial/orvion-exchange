import { Response } from "express";
import { User } from "../models/user.model";
import { Order } from "../models/order.model";
import { Transaction } from "../models/transaction.model";
import { runInTransaction } from "../utils/dbTransaction";
import { emitToUser } from "../services/socket.service";
import { calculateTransferFee, roundMoney } from "../utils/feeCalculations";
import { isValidAmount } from "../utils/validation";
import { HttpError } from "../utils/httpError";
import { AuthRequest } from "../middleware/auth.middleware";

export const transfer = async (req: AuthRequest, res: Response) => {
  const { amount, direction } = req.body;

  if (!isValidAmount(amount)) {
    return res.status(400).json({ message: "Enter a valid amount" });
  }
  if (!["funding_to_trading", "trading_to_funding"].includes(direction)) {
    return res.status(400).json({ message: "Invalid transfer direction" });
  }

  const result = await runInTransaction(async (session) => {
    const user = await User.findById(req.userId).session(session);
    if (!user) throw new HttpError(404, "User not found");
    if (user.isBanned) throw new HttpError(403, "Your account is suspended");

    user.fundingBalance = user.fundingBalance || 0;
    user.tradingBalance = user.tradingBalance || 0;
    user.pendingVolumeRemaining = user.pendingVolumeRemaining || 0;

    if (direction === "funding_to_trading") {
      if (user.fundingBalance < amount) throw new HttpError(400, "Insufficient funding balance");

      const { netAmount } = calculateTransferFee(direction, amount, user.pendingVolumeRemaining);

      user.fundingBalance = roundMoney(user.fundingBalance - amount);
      user.tradingBalance = roundMoney(user.tradingBalance + netAmount);
      user.pendingVolumeRemaining = roundMoney(user.pendingVolumeRemaining + amount);

      await user.save({ session });
      await Transaction.create(
        [{ userId: user._id, type: "transfer_out", amount, fee: 0, netAmount, fromWallet: "funding", toWallet: "trading" }],
        { session }
      );
    } else {
      if (user.tradingBalance < amount) throw new HttpError(400, "Insufficient trading balance");

      // The trading balance backs the open copy trades, so it stays locked until they close
      const hasOpenTrade = await Order.exists({ userId: user._id, status: "active" }).session(session);
      if (hasOpenTrade) throw new HttpError(400, "You have an open trade. You can transfer after it closes.");

      const { fee, netAmount } = calculateTransferFee(direction, amount, user.pendingVolumeRemaining);

      user.tradingBalance = roundMoney(user.tradingBalance - amount);
      user.fundingBalance = roundMoney(user.fundingBalance + netAmount);

      await user.save({ session });
      await Transaction.create(
        [{ userId: user._id, type: "transfer_out", amount, fee, netAmount, fromWallet: "trading", toWallet: "funding" }],
        { session }
      );
    }

    return user;
  });

  emitToUser(req.userId!, "wallet:update", {
    fundingBalance: result.fundingBalance,
    tradingBalance: result.tradingBalance,
    pendingVolumeRemaining: result.pendingVolumeRemaining,
  });

  res.json({
    message: "Transfer successful",
    fundingBalance: result.fundingBalance,
    tradingBalance: result.tradingBalance,
    pendingVolumeRemaining: result.pendingVolumeRemaining,
  });
};

export const getWallet = async (req: AuthRequest, res: Response) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ message: "User not found" });

  res.json({
    fundingBalance: user.fundingBalance || 0,
    tradingBalance: user.tradingBalance || 0,
    pendingVolumeRemaining: user.pendingVolumeRemaining || 0,
  });
};