import mongoose, { Schema, Document } from "mongoose";

export interface IRevenueSettings extends Document {
  resetAt: Date;
  resetBy?: mongoose.Types.ObjectId;
  avatarRevenueResetAt: Date;
  avatarRevenueResetBy?: mongoose.Types.ObjectId;
}

// Singleton document: poori app ke liye ek hi row
const revenueSettingsSchema = new Schema<IRevenueSettings>(
  {
    resetAt: { type: Date, default: () => new Date(0) },
    resetBy: { type: Schema.Types.ObjectId, ref: "User" },
    avatarRevenueResetAt: { type: Date, default: () => new Date(0) },
    avatarRevenueResetBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const RevenueSettings = mongoose.model<IRevenueSettings>("RevenueSettings", revenueSettingsSchema);