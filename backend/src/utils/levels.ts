import { User } from "../models/user.model";
import { LevelAchievement } from "../models/levelAchievement.model";
import { notify } from "./notify";
import { notifyAdmins } from "./notifyAdmins";
import { getLevelForCount } from "../constants/levels";

// Walks up the referral chain and updates every ancestor's qualifying-referral count.
// delta +1: a referred user made their first qualifying deposit.
// delta -1: a qualifying user was deleted.
export const bumpAncestorReferralCounts = async (startUserId: any, delta: 1 | -1) => {
  const start = await User.findById(startUserId).select("referredBy");
  let nextId: string | undefined = start?.referredBy?.toString();
  const visited = new Set<string>();

  while (nextId) {
    if (visited.has(nextId)) break; // avoid an infinite loop on corrupt data
    visited.add(nextId);

    // Admin accounts are outside the referral program (for example a user later made a Manager):
    // their count and level never change and nobody is notified, but the chain above them still counts
    const node = await User.findById(nextId).select("role referredBy");
    if (!node) break;
    if (node.role !== "user") {
      nextId = node.referredBy?.toString();
      continue;
    }

    // Atomic $inc: even two simultaneous deposits never lose a count
    const ancestor = await User.findByIdAndUpdate(
      nextId,
      { $inc: { qualifyingReferralCount: delta } },
      { returnDocument: "after" }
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
        // A record for every new level, with the time it was achieved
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
        // The level dropped: remove the records for levels the user no longer has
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