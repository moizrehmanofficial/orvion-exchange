import { User } from "../models/user.model";
import { notify } from "../utils/notify";
import { emitToUser } from "../services/socket.service";

export const autoApproveBasicKyc = async (userId: string) => {
  // Atomic: only a request that is still "pending" is approved. The delayed job and the
  // maintenance sweep can both run for the same user, but only one of them wins, so one notification.
  const user = await User.findOneAndUpdate(
    { _id: userId, basicVerificationStatus: "pending" },
    { $set: { basicVerificationStatus: "approved", basicReviewedAt: new Date() } },
    { returnDocument: "after" }
  ).select("_id");

  if (!user) return;

  emitToUser(user._id.toString(), "kyc:update", { basicVerificationStatus: "approved" });

  await notify(user._id, "Basic Verification Approved", "Your Basic Verification has been approved", "kyc");
};
