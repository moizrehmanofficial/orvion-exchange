import mongoose, { Schema, Document } from "mongoose";

export interface IAdminLog extends Document {
  adminId: mongoose.Types.ObjectId;
  action: string;
  targetModel?: string;
  targetId?: string;
  details?: string;
  createdAt: Date;
}

const adminLogSchema = new Schema<IAdminLog>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, required: true },
    targetModel: { type: String },
    targetId: { type: String },
    details: { type: String },
  },
  { timestamps: true }
);

export const AdminLog = mongoose.model<IAdminLog>("AdminLog", adminLogSchema);