import { Response } from "express";
import { WebPushSubscription } from "../models/webPushSubscription.model";
import { AuthRequest } from "../middleware/auth.middleware";

export const getVapidPublicKey = async (req: AuthRequest, res: Response) => {
  res.json({ publicKey: process.env.VAPID_PUBLIC_KEY });
};

export const subscribeToPush = async (req: AuthRequest, res: Response) => {
  const { endpoint, keys, device } = req.body;
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    return res.status(400).json({ message: "Invalid subscription data" });
  }

  // Upsert endpoint par hota hai. Agar ye device pehle kisi aur user ke naam tha,
  // to ab current user ka ho jata hai
  await WebPushSubscription.findOneAndUpdate(
    { endpoint },
    { userId: req.userId, endpoint, keys, device },
    { upsert: true }
  );

  res.json({ message: "Subscribed to push notifications" });
};

export const unsubscribeFromPush = async (req: AuthRequest, res: Response) => {
  const { endpoint } = req.body;
  if (!endpoint) return res.status(400).json({ message: "endpoint is required" });

  await WebPushSubscription.deleteOne({ endpoint, userId: req.userId } as any);
  res.json({ message: "Unsubscribed from push notifications" });
};

// Ye device subscribed hai ya nahi (endpoint client bhejta hai)
export const getPushStatus = async (req: AuthRequest, res: Response) => {
  const endpoint = typeof req.query.endpoint === "string" ? req.query.endpoint : "";
  if (!endpoint) return res.json({ isSubscribed: false });

  const exists = await WebPushSubscription.exists({ endpoint, userId: req.userId } as any);
  res.json({ isSubscribed: !!exists });
};