import mongoose, { Schema, Document } from "mongoose";

export interface IWebPushSubscription extends Document {
  userId: mongoose.Types.ObjectId;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  device?: string;
  createdAt: Date;
}

const webPushSubscriptionSchema = new Schema<IWebPushSubscription>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // The endpoint is each browser/device's unique address, hence the unique index
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    device: { type: String },
  },
  { timestamps: true }
);

export const WebPushSubscription = mongoose.model<IWebPushSubscription>(
  "WebPushSubscription",
  webPushSubscriptionSchema
);