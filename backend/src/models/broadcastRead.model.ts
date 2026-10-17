import mongoose, { Schema, Document } from "mongoose";

export interface IBroadcastRead extends Document {
  userId: mongoose.Types.ObjectId;
  notificationId: mongoose.Types.ObjectId;
}

const broadcastReadSchema = new Schema<IBroadcastRead>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  notificationId: { type: Schema.Types.ObjectId, ref: "Notification", required: true },
});

broadcastReadSchema.index({ userId: 1, notificationId: 1 }, { unique: true });

export const BroadcastRead = mongoose.model<IBroadcastRead>("BroadcastRead", broadcastReadSchema);