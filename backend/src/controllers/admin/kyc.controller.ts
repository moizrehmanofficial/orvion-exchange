import { Response } from "express";
import { User } from "../../models/user.model";
import { logAdminAction } from "../../utils/logAdminAction";
import { notify } from "../../utils/notify";
import { getSignedR2Url } from "../../services/r2.service";
import { prefixRegex, containsRegex, toSearchText, parsePagination } from "../../utils/searchHelpers";
import { emitToUser } from "../../services/socket.service";
import { AuthRequest } from "../../middleware/auth.middleware";

const buildSearchFilter = (value: unknown) => {
  const search = toSearchText(value);
  return {
    $or: [
      { uid: prefixRegex(search) },
      { fullName: containsRegex(search) },
      { username: containsRegex(search) },
      { email: containsRegex(search) },
      { phone: containsRegex(search) },
    ],
  };
};

export const getPendingBasicKyc = async (req: AuthRequest, res: Response) => {
  const { search } = req.query;
  const filter: any = { basicVerificationStatus: "pending" };
  if (search) Object.assign(filter, buildSearchFilter(search as string));

  const users = await User.find(filter).select(
    "uid fullName username email basicPhone basicCountry basicAddress basicSubmittedAt"
  );
  res.json(users);
};

export const approveBasicKyc = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const user = await User.findById(id);
  if (!user || user.basicVerificationStatus !== "pending") {
    return res.status(400).json({ message: "Not found or already processed" });
  }
  user.basicVerificationStatus = "approved";
  user.basicReviewedAt = new Date();
  await user.save();
  await logAdminAction(req.userId!, "approve_basic_kyc", "User", id);
  await notify(user._id, "Basic Verification Approved", "Your Basic Verification has been approved", "kyc");
  res.json({ message: "Basic verification approved" });
};

export const rejectBasicKyc = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const rawReason = req.body?.reason;
  const reason = typeof rawReason === "string" ? rawReason.trim().slice(0, 200) : "";
  const user = await User.findById(id);
  if (!user || user.basicVerificationStatus !== "pending") {
    return res.status(400).json({ message: "Not found or already processed" });
  }
  user.basicVerificationStatus = "rejected";
  user.basicRejectionReason = reason || "No reason given";
  user.basicReviewedAt = new Date();
  await user.save();
  await logAdminAction(req.userId!, "reject_basic_kyc", "User", id, reason);
  await notify(user._id, "Basic Verification Rejected", `Reason: ${reason || "No reason given"}`, "kyc");
  res.json({ message: "Basic verification rejected" });
};

export const getPendingAdvanceKyc = async (req: AuthRequest, res: Response) => {
  const { search } = req.query;
  const filter: any = { advanceVerificationStatus: "pending" };
  if (search) Object.assign(filter, buildSearchFilter(search as string));

  const users = await User.find(filter).select(
    "uid fullName username email basicFullName basicPhone basicCountry basicAddress cnicFrontUrl cnicBackUrl selfieUrl advanceSubmittedAt"
  );

  const withUrls = await Promise.all(
    users.map(async (u) => ({
      _id: u._id,
      uid: u.uid,
      fullName: u.fullName,
      username: u.username,
      email: u.email,
      // Approved Basic Verification data, to make the review easier
      basicFullName: u.basicFullName,
      basicPhone: u.basicPhone,
      basicCountry: u.basicCountry,
      basicAddress: u.basicAddress,
      advanceSubmittedAt: u.advanceSubmittedAt,
      cnicFrontUrl: u.cnicFrontUrl ? await getSignedR2Url(u.cnicFrontUrl) : null,
      cnicBackUrl: u.cnicBackUrl ? await getSignedR2Url(u.cnicBackUrl) : null,
      selfieUrl: u.selfieUrl ? await getSignedR2Url(u.selfieUrl) : null,
    }))
  );

  res.json(withUrls);
};

export const approveAdvanceKyc = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const user = await User.findById(id);
  if (!user || user.advanceVerificationStatus !== "pending") {
    return res.status(400).json({ message: "Not found or already processed" });
  }
  user.advanceVerificationStatus = "approved";
  user.advanceReviewedAt = new Date();
  await user.save();
  await logAdminAction(req.userId!, "approve_advance_kyc", "User", id);
  emitToUser(id, "kyc:update", { advanceVerificationStatus: "approved" });
  await notify(user._id, "Advance Verification Approved", "Your Advance Verification has been approved. You can now withdraw.", "kyc");
  res.json({ message: "Advance verification approved" });
};

export const rejectAdvanceKyc = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const rawReason = req.body?.reason;
  const reason = typeof rawReason === "string" ? rawReason.trim().slice(0, 200) : "";
  const user = await User.findById(id);
  if (!user || user.advanceVerificationStatus !== "pending") {
    return res.status(400).json({ message: "Not found or already processed" });
  }
  user.advanceVerificationStatus = "rejected";
  user.advanceRejectionReason = reason || "No reason given";
  user.advanceReviewedAt = new Date();
  await user.save();
  await logAdminAction(req.userId!, "reject_advance_kyc", "User", id, reason);
  emitToUser(id, "kyc:update", { advanceVerificationStatus: "rejected" });
  await notify(user._id, "Advance Verification Rejected", `Reason: ${reason || "No reason given"}`, "kyc");
  res.json({ message: "Advance verification rejected" });
};

export const getKycHistory = async (req: AuthRequest, res: Response) => {
  const { search, page = "1", limit = "20" } = req.query;
  const { pageNum, limitNum } = parsePagination(page, limit);

  const filter: any = {
    $and: [
      { $or: [{ basicVerificationStatus: { $in: ["approved", "rejected"] } }, { advanceVerificationStatus: { $in: ["approved", "rejected"] } }] },
    ],
  };
  if (search) filter.$and.push(buildSearchFilter(search as string));

  const total = await User.countDocuments(filter);
  const users = await User.find(filter)
    .select("uid fullName username email basicVerificationStatus basicReviewedAt advanceVerificationStatus advanceReviewedAt")
    .sort({ updatedAt: -1 })
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum);

  res.json({ users, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
};