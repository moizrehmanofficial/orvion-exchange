import mongoose, { Schema, Document } from "mongoose";

export interface ISignal extends Document {
  title: string;
  coin: string;
  direction: "buy" | "sell";
  durationMinutes: number;
  visibilityMinutes: number;
  visibleUntil: Date;
  description?: string;
  isActive: boolean;
  followerCount: number;
  targetUserIds: mongoose.Types.ObjectId[]; // empty array = public (visible to everyone)
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const signalSchema = new Schema<ISignal>(
  {
    title: { type: String, required: true },
    coin: { type: String, required: true },
    direction: { type: String, enum: ["buy", "sell"], default: "buy" },
    durationMinutes: { type: Number, required: true },
    visibilityMinutes: { type: Number, required: true, default: 15 },
    visibleUntil: { type: Date, required: true },
    description: { type: String },
    isActive: { type: Boolean, default: true },
    followerCount: { type: Number, default: 0 },
    targetUserIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export const Signal = mongoose.model<ISignal>("Signal", signalSchema);