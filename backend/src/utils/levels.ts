import { User } from "../models/user.model";
import { LevelAchievement } from "../models/levelAchievement.model";
import { notify } from "./notify";
import { notifyAdmins } from "./notifyAdmins";
import { getLevelForCount } from "../constants/levels";

// Referral chain mein upar chalte hue har ancestor ka qualifying-referral count update karta hai.
// delta +1: koi referred user ne apni pehli qualifying deposit ki.
// delta -1: koi qualifying user delete hua.
export const bumpAncestorReferralCounts = async (startUserId: any, delta: 1 | -1) => {
  const start = await User.findById(startUserId).select("referredBy");
  let nextId: string | undefined = start?.referredBy?.toString();
  const visited = new Set<string>();

  while (nextId) {
    if (visited.has(nextId)) break; // corrupt data mein infinite loop se bachao
    visited.add(nextId);

    // Atomic $inc — do deposits ek saath aayein to bhi koi count lost nahi hoga
    const ancestor = await User.findByIdAndUpdate(
      nextId,
      { $inc: { qualifyingReferralCount: delta } },
      { new: true }
    ).select("fullName uid referredBy qualifyingReferralCount");
    if (!ancestor) break;

    const rawCount = ancestor.qualifyingReferralCount;
    const oldCount = Math.max(0, rawCount - delta);
    let newCount = rawCount;
    if (newCount < 0) {
      await User.updateOne({ _id: ancestor._id }, { qualifyingReferralCount: 0 });
      newCount = 0;
    }

    const oldLevel = getLevelForCount(oldCount);
    const newLevel = getLevelForCount(newCount);

    if (newLevel.level !== oldLevel.level) {
      await User.updateOne({ _id: ancestor._id }, { level: newLevel.level });

      if (newLevel.level > oldLevel.level) {
        // Har naye level ka record, achieve karne ke waqt ke sath
        for (let lvl = oldLevel.level + 1; lvl <= newLevel.level; lvl++) {
          await LevelAchievement.updateOne(
            { userId: ancestor._id, level: lvl },
            { $setOnInsert: { achievedAt: new Date() } },
            { upsert: true }
          );
        }

        await notify(
          ancestor._id,
          "Level Up!",
          `Congratulations! You have reached ${newLevel.label} with ${newCount} qualifying referrals.`,
          "system",
          "/profile/referrals"
        );

        await notifyAdmins(
          "User Reached New Level",
          `${ancestor.fullName} (UID: ${ancestor.uid}) achieved ${newLevel.label} with ${newCount} qualifying referrals`,
          "system",
          "/admin/levels"
        );
      } else {
        // Level gir gaya — jo levels ab user ke paas nahi, unke records hata do
        await LevelAchievement.deleteMany({ userId: ancestor._id, level: { $gt: newLevel.level } });

        await notify(
          ancestor._id,
          "Level Adjusted",
          `Your level has been adjusted to ${newLevel.label} based on your current team size.`,
          "system",
          "/profile/referrals"
        );
      }
    }

    nextId = ancestor.referredBy?.toString();
  }
};