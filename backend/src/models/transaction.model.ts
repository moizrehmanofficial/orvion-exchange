import mongoose, { Schema, Document } from "mongoose";

export interface ITransaction extends Document {
  userId: mongoose.Types.ObjectId;
  type: "deposit" | "withdrawal" | "transfer_in" | "transfer_out" | "trade_pnl" | "avatar_purchase";
  amount: number;
  requestedAmount?: number;
  fee: number;
  netAmount: number;
  status: "pending" | "approved" | "rejected" | "completed" | "underpaid";
  resolution?: "auto" | "admin_full" | "admin_partial" | "admin_rejected";
  resolvedBy?: mongoose.Types.ObjectId;
  fromWallet?: "funding" | "trading";
  toWallet?: "funding" | "trading";
  note?: string;
  provider?: "nowpayments" | "manual";
  providerPaymentId?: string;
  depositAddress?: string;
  payAmount?: number;
  actuallyPaid?: number;
  outcomeAmount?: number;
  // Underpaid deposit approved in full: the rest was paid straight to the company wallet
  receivedOutsideGateway?: number;
  network?: string;
  currency?: string;
  estimatedNetworkFee?: number;
  expiresAt?: Date;
  lastStatusCheckAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const transactionSchema = new Schema<ITransaction>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: ["deposit", "withdrawal", "transfer_in", "transfer_out", "trade_pnl", "avatar_purchase"],
      required: true,
    },
    amount: { type: Number, required: true },
    requestedAmount: { type: Number },
    fee: { type: Number, default: 0 },
    netAmount: { type: Number, required: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "completed", "underpaid"],
      default: "completed",
    },
    resolution: { type: String, enum: ["auto", "admin_full", "admin_partial", "admin_rejected"] },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    fromWallet: { type: String, enum: ["funding", "trading"] },
    toWallet: { type: String, enum: ["funding", "trading"] },
    note: { type: String },
    provider: { type: String, enum: ["nowpayments", "manual"] },
    providerPaymentId: { type: String, index: true },
    depositAddress: { type: String },
    payAmount: { type: Number },
    actuallyPaid: { type: Number },
    outcomeAmount: { type: Number },
    receivedOutsideGateway: { type: Number },
    network: { type: String },
    currency: { type: String },
    estimatedNetworkFee: { type: Number },
    expiresAt: { type: Date },
    lastStatusCheckAt: { type: Date },
  },
  { timestamps: true }
);

transactionSchema.index({ type: 1, status: 1, createdAt: -1 });
transactionSchema.index({ userId: 1, type: 1, createdAt: -1 });
transactionSchema.index({ status: 1, expiresAt: 1 });
transactionSchema.index({ type: 1, status: 1, updatedAt: -1 });

export const Transaction = mongoose.model<ITransaction>("Transaction", transactionSchema);