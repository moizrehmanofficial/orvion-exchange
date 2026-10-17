import "../config/env";
import { connectDB } from "../config/db";
import { User } from "../models/user.model";
import { LevelAchievement } from "../models/levelAchievement.model";
import { getLevelForCount } from "../constants/levels";
import mongoose from "mongoose";

const run = async () => {
  await connectDB();

  const users = await User.find({ qualifyingReferralCount: { $gt: 0 } }).select(
    "qualifyingReferralCount level updatedAt"
  );

  let created = 0;
  for (const u of users) {
    const current = getLevelForCount(u.qualifyingReferralCount || 0).level;

    for (let lvl = 1; lvl <= current; lvl++) {
      const result = await LevelAchievement.updateOne(
        { userId: u._id, level: lvl },
        { $setOnInsert: { achievedAt: u.updatedAt } },
        { upsert: true }
      );
      if (result.upsertedCount) created++;
    }

    if (u.level !== current) await User.updateOne({ _id: u._id }, { level: current });
  }

  console.log(`Done. ${created} achievement records created.`);
  await mongoose.disconnect();
  process.exit(0);
};

run();