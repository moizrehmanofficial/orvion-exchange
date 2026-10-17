import mongoose, { Schema, Document } from "mongoose";

export interface IOrder extends Document {
  userId: mongoose.Types.ObjectId;
  signalId: mongoose.Types.ObjectId;
  coin: string;
  direction: "buy" | "sell";
  tradingBalanceAtOpen: number;
  marginAmount: number; // trading balance ka 1% — display ke liye "kitne $ pe trade lagi hai"
  profitPercent: number;
  profitAmount: number;
  entryPrice: number;
  exitPrice?: number;
  expiresAt: Date;
  status: "active" | "completed" | "cancelled";
  openedAt: Date;
  closedAt?: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    signalId: { type: Schema.Types.ObjectId, ref: "Signal", required: true },
    coin: { type: String, required: true },
    direction: { type: String, enum: ["buy", "sell"], default: "buy" },
    tradingBalanceAtOpen: { type: Number, required: true },
    marginAmount: { type: Number, required: true },
    profitPercent: { type: Number, required: true },
    profitAmount: { type: Number, required: true },
    entryPrice: { type: Number, required: true },
    exitPrice: { type: Number },
    expiresAt: { type: Date, required: true },
    status: { type: String, enum: ["active", "completed", "cancelled"], default: "active" },
    openedAt: { type: Date, required: true },
    closedAt: { type: Date },
  },
  { timestamps: true }
);

orderSchema.index({ userId: 1, signalId: 1 }, { unique: true });
orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ status: 1, expiresAt: 1 });

export const Order = mongoose.model<IOrder>("Order", orderSchema);