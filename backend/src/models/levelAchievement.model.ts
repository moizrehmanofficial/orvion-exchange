import mongoose, { Schema, Document } from "mongoose";

export interface ILevelAchievement extends Document {
  userId: mongoose.Types.ObjectId;
  level: number;
  achievedAt: Date;
}

const levelAchievementSchema = new Schema<ILevelAchievement>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  level: { type: Number, required: true },
  achievedAt: { type: Date, required: true, default: Date.now },
});

// Ek user ek level sirf ek dafa achieve karta hai
levelAchievementSchema.index({ userId: 1, level: 1 }, { unique: true });
levelAchievementSchema.index({ level: 1, achievedAt: -1 });

export const LevelAchievement = mongoose.model<ILevelAchievement>("LevelAchievement", levelAchievementSchema);