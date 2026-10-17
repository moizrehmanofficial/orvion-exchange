import mongoose, { Schema, Document } from "mongoose";

export interface IWithdrawalAddress extends Document {
  userId: mongoose.Types.ObjectId;
  network: "TRC20" | "ERC20" | "BEP20";
  address: string;
  label: string;
  status: "active" | "removed";
  verifiedAt: Date;
  usableAfter: Date;
  createdAt: Date;
}

const withdrawalAddressSchema = new Schema<IWithdrawalAddress>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    network: { type: String, enum: ["TRC20", "ERC20", "BEP20"], required: true },
    address: { type: String, required: true },
    label: { type: String, required: true },
    status: { type: String, enum: ["active", "removed"], default: "active" },
    verifiedAt: { type: Date, required: true },
    usableAfter: { type: Date, required: true },
  },
  { timestamps: true }
);

export const WithdrawalAddress = mongoose.model<IWithdrawalAddress>(
  "WithdrawalAddress",
  withdrawalAddressSchema
);