import { Response } from "express";
import { Notification } from "../../models/notification.model";
import { notify } from "../../utils/notify";
import { logAdminAction } from "../../utils/logAdminAction";
import { AuthRequest } from "../../middleware/auth.middleware";

export const sendBroadcast = async (req: AuthRequest, res: Response) => {
  const { title, message } = req.body;

  if (!title || !message) {
    return res.status(400).json({ message: "title and message are required" });
  }

  await notify(null, title, message, "broadcast");

  await logAdminAction(req.userId!, "send_broadcast", undefined, undefined, title);

  res.json({ message: "Broadcast sent to all users" });
};

export const getBroadcastHistory = async (req: AuthRequest, res: Response) => {
  const { page = "1", limit = "20" } = req.query;
  const pageNum = parseInt(page as string);
  const limitNum = parseInt(limit as string);

  // "as any" — Mongoose v9 ke naye internal filter-type (_QueryFilter) ke sath
  // TypeScript "type" field ko strict enum literal maangta hai jabke hum yahan
  // plain object likh rahe hain jo "string" ban jata hai. Runtime pe koi farq
  // nahi padta (Mongoose khud query ko sahi se handle karta hai), sirf
  // type-checker ko bypass kar rahe hain isi jagah.
  const filter = { type: "broadcast", userId: { $exists: false } } as any;

  const total = await Notification.countDocuments(filter);
  const broadcasts = await Notification.find(filter)
    .sort({ createdAt: -1 })
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum);

  res.json({ broadcasts, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
};