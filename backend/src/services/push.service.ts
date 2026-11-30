import webpush from "web-push";
import { WebPushSubscription } from "../models/webPushSubscription.model";

webpush.setVapidDetails(
  process.env.VAPID_SUBJECT!,
  process.env.VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!
);

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

const CHUNK_SIZE = 100;

const sendToSubscriptions = async (subs: any[], payload: PushPayload) => {
  const body = JSON.stringify(payload);

  // In chunks of 100, so thousands of subscriptions are not sent at once
  for (let i = 0; i < subs.length; i += CHUNK_SIZE) {
    const chunk = subs.slice(i, i + CHUNK_SIZE);
    await Promise.all(
      chunk.map(async (sub) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } } as any,
            body,
            { TTL: 60 * 60 * 24 } // if the device is offline, keep trying to deliver for 24 hours
          );
        } catch (err: any) {
          // 404/410 means the subscription expired (permission removed, app uninstalled)
          if (err.statusCode === 404 || err.statusCode === 410) {
            await WebPushSubscription.deleteOne({ _id: sub._id });
          } else {
            console.error("Push failed:", err.statusCode, err.message);
          }
        }
      })
    );
  }
};

export const sendPushToUsers = async (userIds: unknown[], payload: PushPayload) => {
  if (userIds.length === 0) return;
  const subs = await WebPushSubscription.find({ userId: { $in: userIds } } as any);
  await sendToSubscriptions(subs, payload);
};

// For broadcasts: all subscriptions, in batches of 500
export const sendPushToAll = async (payload: PushPayload) => {
  let lastId: any = null;
  while (true) {
    const filter: any = lastId ? { _id: { $gt: lastId } } : {};
    const batch = await WebPushSubscription.find(filter).sort({ _id: 1 }).limit(500);
    if (batch.length === 0) break;
    await sendToSubscriptions(batch, payload);
    lastId = batch[batch.length - 1]._id;
  }
};