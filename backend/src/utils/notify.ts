import mongoose from "mongoose";
import { Notification } from "../models/notification.model";
import { emitToUser, emitToAll } from "../services/socket.service";
import { sendPushToUsers, sendPushToAll } from "../services/push.service";

type NotificationType =
  | "deposit"
  | "withdrawal"
  | "kyc"
  | "trade"
  | "referral"
  | "salary"
  | "system"
  | "broadcast";

// Caller link na de to notification ki type se destination khud ban jata hai,
// isliye har notify() call-site badalna nahi parta
const DEFAULT_LINKS: Record<NotificationType, string> = {
  deposit: "/assets/history",
  withdrawal: "/assets/withdrawals",
  kyc: "/profile/kyc",
  referral: "/profile/referrals",
  trade: "/trade",
  salary: "/assets",
  system: "/notifications",
  broadcast: "/notifications",
};

export const notify = async (
  userId: string | mongoose.Types.ObjectId | null,
  title: string,
  message: string,
  type: NotificationType,
  link?: string
) => {
  const resolvedLink = link || DEFAULT_LINKS[type];

  const notification = await Notification.create({
    userId: userId || undefined,
    title,
    message,
    type,
    link: resolvedLink,
  });

  const payload = {
    _id: notification._id,
    title,
    message,
    type,
    link: resolvedLink,
    isRead: false,
    createdAt: notification.createdAt,
  };

  // Push fire-and-forget hai. Push fail ho jaye to bhi asal kaam (deposit credit,
  // withdrawal approve waghera) kabhi nahi rukna chahiye
  if (userId) {
    emitToUser(userId.toString(), "notification:new", payload);
    sendPushToUsers([userId], { title, body: message, url: resolvedLink }).catch((err) =>
      console.error("Push send failed:", err)
    );
  } else {
    emitToAll("notification:new", payload);
    sendPushToAll({ title, body: message, url: resolvedLink }).catch((err) =>
      console.error("Broadcast push failed:", err)
    );
  }
};