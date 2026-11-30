import { Response } from "express";
import { Signal } from "../models/signal.model";
import { Order } from "../models/order.model";
import { User } from "../models/user.model";
import { getPrice, SUPPORTED_COINS } from "../services/price.service";
import { tradeQueue } from "../jobs/queue";
import { calculateCopyTradeProfit, ESTIMATED_ROI_PERCENT, roundMoney } from "../utils/feeCalculations";
import { notify } from "../utils/notify";
import { AuthRequest } from "../middleware/auth.middleware";
import mongoose from "mongoose";

export const createSignal = async (req: AuthRequest, res: Response) => {
  const { title, coin, direction, durationMinutes, visibilityMinutes, description, targetUserIds } = req.body;
  const isMinutes = (v: unknown) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 1440;

  if (typeof title !== "string" || !title.trim() || title.length > 80) {
    return res.status(400).json({ message: "Title must be 1-80 characters" });
  }
  if (typeof coin !== "string" || !SUPPORTED_COINS.includes(coin)) {
    return res.status(400).json({ message: "Unsupported coin" });
  }
  if (!isMinutes(durationMinutes)) {
    return res.status(400).json({ message: "Trade duration must be 1-1440 minutes" });
  }
  if (visibilityMinutes !== undefined && !isMinutes(visibilityMinutes)) {
    return res.status(400).json({ message: "Visibility must be 1-1440 minutes" });
  }
  if (description !== undefined && (typeof description !== "string" || description.length > 500)) {
    return res.status(400).json({ message: "Description must be 500 characters or less" });
  }
  if (
    targetUserIds !== undefined &&
    (!Array.isArray(targetUserIds) ||
      !targetUserIds.every((id: unknown) => typeof id === "string" && mongoose.isValidObjectId(id)))
  ) {
    return res.status(400).json({ message: "Invalid target users" });
  }

  const visibility = visibilityMinutes || 15;
  const visibleUntil = new Date(Date.now() + visibility * 60 * 1000);
  const isTargeted = Array.isArray(targetUserIds) && targetUserIds.length > 0;

  const signal = await Signal.create({
    title,
    coin,
    direction: direction === "sell" ? "sell" : "buy",
    durationMinutes,
    visibilityMinutes: visibility,
    visibleUntil,
    description,
    isActive: true,
    targetUserIds: isTargeted ? targetUserIds : [],
    createdBy: req.userId,
  });

  // Targeted signal ho to sirf unhi users ko turant notify kar dete hain — taake
  // unhe pata chale ke unke liye ek exclusive signal aayi hai, baaki users ko kuch nahi jata
  if (isTargeted) {
    await Promise.all(
      targetUserIds.map((uid: string) =>
        notify(uid, "Exclusive Signal Available", `A new signal "${title}" is available just for you`, "trade")
      )
    );
  }

  res.json({ message: "Signal created", signal });
};

export const getActiveSignals = async (req: AuthRequest, res: Response) => {
  const signals = await Signal.find({
    isActive: true,
    visibleUntil: { $gt: new Date() },
    // Public signal (targetUserIds khali) YA is user ke liye specifically targeted ho
    $or: [{ targetUserIds: { $size: 0 } }, { targetUserIds: req.userId }],
  })
    .select("-targetUserIds -createdBy")
    .sort({ createdAt: -1 });
  res.json(signals);
};

export const getAllSignalsForAdmin = async (req: AuthRequest, res: Response) => {
  const signals = await Signal.find()
    .populate("targetUserIds", "fullName uid")
    .sort({ createdAt: -1 })
    .limit(50);
  res.json(signals);
};

export const deactivateSignal = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const signal = await Signal.findById(id);
  if (!signal) return res.status(404).json({ message: "Signal not found" });

  signal.isActive = false;
  await signal.save();

  res.json({ message: "Signal deactivated" });
};

export const followSignal = async (req: AuthRequest, res: Response) => {
  const { signalId } = req.body;
  if (!signalId) return res.status(400).json({ message: "signalId is required" });

  const signal = await Signal.findById(signalId);
  if (!signal || !signal.isActive) {
    return res.status(400).json({ message: "This signal is not available" });
  }

  if (signal.visibleUntil < new Date()) {
    return res.status(400).json({ message: "This signal is no longer available to follow" });
  }

  // Server-side bhi verify karo ke agar signal targeted hai, ye user usme shamil hai —
  // taake koi seedha API call kar ke bypass na kar sake
  if (signal.targetUserIds && signal.targetUserIds.length > 0) {
    const isTargetedUser = signal.targetUserIds.some((id) => id.toString() === req.userId);
    if (!isTargetedUser) {
      return res.status(403).json({ message: "This signal is not available to you" });
    }
  }

  const existingOrder = await Order.findOne({ userId: req.userId, signalId });
  if (existingOrder) {
    return res.status(400).json({ message: "You have already followed this signal" });
  }

  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ message: "User not found" });
  if (user.isBanned) return res.status(403).json({ message: "Your account is suspended" });

  const tradingBalance = user.tradingBalance || 0;
  if (tradingBalance <= 0) {
    return res.status(400).json({ message: "Your trading wallet has no funds" });
  }

  const entryPrice = await getPrice(signal.coin);
  const marginAmount = calculateCopyTradeProfit(tradingBalance);
  const profitAmount = roundMoney(marginAmount * ESTIMATED_ROI_PERCENT);
  const expiresAt = new Date(Date.now() + signal.durationMinutes * 60 * 1000);

  const order = await Order.create({
    userId: user._id,
    signalId: signal._id,
    coin: signal.coin,
    direction: signal.direction,
    tradingBalanceAtOpen: tradingBalance,
    marginAmount,
    profitPercent: 1,
    profitAmount,
    entryPrice,
    expiresAt,
    status: "active",
    openedAt: new Date(),
  });

  // $inc is atomic, so the count stays correct even when many users follow at once
  await Signal.updateOne({ _id: signal._id }, { $inc: { followerCount: 1 } });

  await tradeQueue.add(
    "complete-trade",
    { orderId: order._id.toString() },
    { delay: signal.durationMinutes * 60 * 1000 }
  );

  res.json({ message: "Signal followed successfully", order });
};

export const getMyOrders = async (req: AuthRequest, res: Response) => {
  const orders = await Order.find({ userId: req.userId }).sort({ createdAt: -1 });
  res.json(orders);
};

export const getMyEarnings = async (req: AuthRequest, res: Response) => {
  const result = await Order.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(req.userId), status: "completed" } },
    { $group: { _id: null, total: { $sum: "$profitAmount" } } },
  ]);
  res.json({ totalSignalEarnings: result[0]?.total || 0 });
};