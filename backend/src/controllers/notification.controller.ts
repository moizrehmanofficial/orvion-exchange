import { Response } from "express";
import { Notification } from "../models/notification.model";
import { BroadcastRead } from "../models/broadcastRead.model";
import { User } from "../models/user.model";
import { AuthRequest } from "../middleware/auth.middleware";

export const getMyNotifications = async (req: AuthRequest, res: Response) => {
  const me = await User.findById(req.userId).select("createdAt");
  if (!me) return res.status(404).json({ message: "User not found" });

  // A new user does not see broadcasts sent before they registered
  const items: any[] = await Notification.find({
    $or: [
      { userId: req.userId },
      { userId: { $exists: false }, createdAt: { $gte: me.createdAt } },
    ],
  })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  const broadcastIds = items.filter((n) => !n.userId).map((n) => n._id);
  const reads: any[] = broadcastIds.length
    ? await BroadcastRead.find({ userId: req.userId, notificationId: { $in: broadcastIds } })
        .select("notificationId")
        .lean()
    : [];
  const readSet = new Set(reads.map((r) => r.notificationId.toString()));

  res.json(items.map((n) => (n.userId ? n : { ...n, isRead: readSet.has(n._id.toString()) })));
};

export const markNotificationRead = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const n = await Notification.findById(id).select("userId");
  if (!n) return res.status(404).json({ message: "Notification not found" });

  if (n.userId) {
    if (n.userId.toString() !== req.userId) return res.status(404).json({ message: "Notification not found" });
    await Notification.updateOne({ _id: id }, { isRead: true });
  } else {
    // Broadcast: only this user's read record is created, other users are not affected
    await BroadcastRead.updateOne(
      { userId: req.userId, notificationId: id },
      { $setOnInsert: { userId: req.userId, notificationId: id } },
      { upsert: true }
    );
  }

  res.json({ message: "Marked as read" });
};

export const getUnreadCount = async (req: AuthRequest, res: Response) => {
  const me = await User.findById(req.userId).select("createdAt");
  if (!me) return res.json({ count: 0 });

  const [personal, totalBroadcasts, readBroadcasts] = await Promise.all([
    Notification.countDocuments({ userId: req.userId, isRead: false }),
    Notification.countDocuments({ userId: { $exists: false }, createdAt: { $gte: me.createdAt } }),
    BroadcastRead.countDocuments({ userId: req.userId }),
  ]);

  res.json({ count: personal + Math.max(0, totalBroadcasts - readBroadcasts) });
};