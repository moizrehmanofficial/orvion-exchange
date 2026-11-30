import { Response } from "express";
import { WebPushSubscription } from "../models/webPushSubscription.model";
import { AuthRequest } from "../middleware/auth.middleware";

const MAX_SUBSCRIPTIONS_PER_USER = 10;

// Only real browser push services are accepted. Otherwise anyone could register any
// URL and make the server send POST requests to it (SSRF / request amplification).
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^android\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
  /^web\.push\.apple\.com$/,
  /\.push\.apple\.com$/,
];

const isPushEndpoint = (value: unknown): value is string => {
  if (typeof value !== "string" || value.length > 1000) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && PUSH_HOSTS.some((re) => re.test(url.hostname));
  } catch {
    return false;
  }
};

const isKey = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= 200;

export const getVapidPublicKey = async (req: AuthRequest, res: Response) => {
  res.json({ publicKey: process.env.VAPID_PUBLIC_KEY });
};

export const subscribeToPush = async (req: AuthRequest, res: Response) => {
  const { endpoint, keys, device } = req.body || {};
  if (!isPushEndpoint(endpoint) || !isKey(keys?.p256dh) || !isKey(keys?.auth)) {
    return res.status(400).json({ message: "Invalid subscription data" });
  }

  const alreadyMine = await WebPushSubscription.exists({ endpoint, userId: req.userId } as any);
  if (!alreadyMine) {
    const count = await WebPushSubscription.countDocuments({ userId: req.userId } as any);
    if (count >= MAX_SUBSCRIPTIONS_PER_USER) {
      // Drop this user's oldest device so the newest one still gets notifications
      const oldest = await WebPushSubscription.findOne({ userId: req.userId } as any).sort({ createdAt: 1 });
      if (oldest) await WebPushSubscription.deleteOne({ _id: oldest._id });
    }
  }

  // Upsert on the endpoint. If this device belonged to another user before,
  // it now belongs to the current user
  await WebPushSubscription.findOneAndUpdate(
    { endpoint },
    {
      userId: req.userId,
      endpoint,
      keys: { p256dh: keys.p256dh, auth: keys.auth },
      device: typeof device === "string" ? device.slice(0, 100) : undefined,
    },
    { upsert: true }
  );

  res.json({ message: "Subscribed to push notifications" });
};

export const unsubscribeFromPush = async (req: AuthRequest, res: Response) => {
  const { endpoint } = req.body || {};
  if (typeof endpoint !== "string" || !endpoint) return res.status(400).json({ message: "endpoint is required" });

  await WebPushSubscription.deleteOne({ endpoint, userId: req.userId } as any);
  res.json({ message: "Unsubscribed from push notifications" });
};

// Whether this device is subscribed (the client sends the endpoint)
export const getPushStatus = async (req: AuthRequest, res: Response) => {
  const endpoint = typeof req.query.endpoint === "string" ? req.query.endpoint : "";
  if (!endpoint) return res.json({ isSubscribed: false });

  const exists = await WebPushSubscription.exists({ endpoint, userId: req.userId } as any);
  res.json({ isSubscribed: !!exists });
};
