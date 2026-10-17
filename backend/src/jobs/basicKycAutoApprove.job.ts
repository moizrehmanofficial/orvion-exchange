import { User } from "../models/user.model";
import { notify } from "../utils/notify";
import { emitToUser } from "../services/socket.service";

export const autoApproveBasicKyc = async (userId: string) => {
  const user = await User.findById(userId);

  if (!user || user.basicVerificationStatus !== "pending") return;

  user.basicVerificationStatus = "approved";
  user.basicReviewedAt = new Date();
  await user.save();

  emitToUser(user._id.toString(), "kyc:update", { basicVerificationStatus: "approved" });

  await notify(user._id, "Basic Verification Approved", "Your Basic Verification has been approved", "kyc");
};