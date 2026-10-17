import mongoose, { Schema, Document } from "mongoose";

interface IRecipient {
  userId: mongoose.Types.ObjectId;
  fullName: string;
  email: string;
}

export interface ISalaryLog extends Document {
  amount: number;
  recipients: IRecipient[];
  totalPaid: number;
  note: string;
  sentBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const salaryLogSchema = new Schema<ISalaryLog>(
  {
    amount: { type: Number, required: true },
    recipients: [
      {
        userId: { type: Schema.Types.ObjectId, ref: "User" },
        fullName: String,
        email: String,
      },
    ],
    totalPaid: { type: Number, required: true },
    note: { type: String },
    sentBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export const SalaryLog = mongoose.model<ISalaryLog>("SalaryLog", salaryLogSchema);