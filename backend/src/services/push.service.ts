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

  // 100-100 ke chunks mein, taake hazaron subscriptions ek saath na phatein
  for (let i = 0; i < subs.length; i += CHUNK_SIZE) {
    const chunk = subs.slice(i, i + CHUNK_SIZE);
    await Promise.all(
      chunk.map(async (sub) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } } as any,
            body,
            { TTL: 60 * 60 * 24 } // device offline ho to 24 ghante tak deliver karne ki koshish
          );
        } catch (err: any) {
          // 404/410 matlab subscription expire ho chuki hai (permission hata di, app uninstall)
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

// Broadcast ke liye: saari subscriptions, 500-500 ke batches mein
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