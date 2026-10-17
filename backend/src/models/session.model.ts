import mongoose, { Schema, Document } from "mongoose";

export interface ISession extends Document {
  userId: mongoose.Types.ObjectId;
  refreshToken: string;
  createdAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    refreshToken: { type: String, required: true },
  },
  { timestamps: true }
);

export const Session = mongoose.model<ISession>("Session", sessionSchema);