import { parsePagination } from "../../utils/searchHelpers";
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
  const { pageNum, limitNum } = parsePagination(page, limit);

  // "as any": with Mongoose v9's new internal filter type (_QueryFilter),
  // TypeScript expects the "type" field to be a strict enum literal, while here
  // we write a plain object that becomes "string". It makes no difference at
  // runtime (Mongoose handles the query correctly); we only bypass the
  // type checker in this one place.
  const filter = { type: "broadcast", userId: { $exists: false } } as any;

  const total = await Notification.countDocuments(filter);
  const broadcasts = await Notification.find(filter)
    .sort({ createdAt: -1 })
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum);

  res.json({ broadcasts, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
};