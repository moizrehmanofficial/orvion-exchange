import { Response } from "express";
import { User } from "../models/user.model";
import { uploadToR2 } from "../services/r2.service";
import { notifyAdmins } from "../utils/notifyAdmins";
import { basicKycQueue } from "../jobs/queue";
import { AuthRequest } from "../middleware/auth.middleware";

const BASIC_AUTO_APPROVE_DELAY_MS = 60 * 1000; // 1 minute

export const submitBasicKyc = async (req: AuthRequest, res: Response) => {
  // Only real strings of a sensible length (objects, arrays and huge text are rejected)
  const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() && v.trim().length <= max ? v.trim() : null);
  const fullName = text(req.body?.fullName, 100);
  const phone = text(req.body?.phone, 30);
  const country = text(req.body?.country, 60);
  const address = text(req.body?.address, 300);

  if (!fullName || !phone || !country || !address) {
    return res.status(400).json({
      message: "Full name (max 100), phone (max 30), country (max 60) and address (max 300) are required",
    });
  }
  if (!/^[+\d\s()-]{6,30}$/.test(phone)) {
    return res.status(400).json({ message: "Enter a valid phone number" });
  }

  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ message: "User not found" });
  if (user.basicVerificationStatus === "approved") {
    return res.status(400).json({ message: "Basic verification is already approved" });
  }
  if (user.basicVerificationStatus === "pending") {
    return res.status(400).json({ message: "Basic verification is already submitted and will be approved shortly" });
  }

  user.basicFullName = fullName;
  user.basicPhone = phone;
  user.basicCountry = country;
  user.basicAddress = address;
  user.basicVerificationStatus = "pending";
  user.basicSubmittedAt = new Date();
  await user.save();

  // Basic Verification is approved automatically after 1 minute;
  // there is no manual admin review for this step
  await basicKycQueue.add(
    "auto-approve",
    { userId: user._id.toString() },
    { delay: BASIC_AUTO_APPROVE_DELAY_MS }
  );

  res.json({ message: "Basic verification submitted and will be approved shortly" });
};

export const submitAdvanceKyc = async (req: AuthRequest, res: Response) => {
  const files = (req as any).files;

  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ message: "User not found" });
  if (user.basicVerificationStatus !== "approved") {
    return res.status(400).json({ message: "Please complete Basic Verification first" });
  }
  if (user.advanceVerificationStatus === "approved") {
    return res.status(400).json({ message: "Advance verification is already approved" });
  }
  // While an admin is reviewing, the documents cannot be swapped
  if (user.advanceVerificationStatus === "pending") {
    return res.status(400).json({ message: "Advance verification is already under review" });
  }
  if (!files?.cnicFront?.[0] || !files?.cnicBack?.[0] || !files?.selfie?.[0]) {
    return res.status(400).json({ message: "CNIC front, CNIC back, and selfie are all required" });
  }

  const timestamp = Date.now();
  const cnicFrontKey = await uploadToR2(files.cnicFront[0].buffer, `kyc/${req.userId}/cnic-front-${timestamp}.jpg`, files.cnicFront[0].mimetype);
  const cnicBackKey = await uploadToR2(files.cnicBack[0].buffer, `kyc/${req.userId}/cnic-back-${timestamp}.jpg`, files.cnicBack[0].mimetype);
  const selfieKey = await uploadToR2(files.selfie[0].buffer, `kyc/${req.userId}/selfie-${timestamp}.jpg`, files.selfie[0].mimetype);

  user.cnicFrontUrl = cnicFrontKey;
  user.cnicBackUrl = cnicBackKey;
  user.selfieUrl = selfieKey;
  user.advanceVerificationStatus = "pending";
  user.advanceSubmittedAt = new Date();
  await user.save();

  await notifyAdmins(
    "New Advance Verification Submitted",
    `${user.fullName} submitted CNIC documents for Advance Verification`,
    "kyc",
    "/admin/kyc"
  );

  res.json({ message: "Advance verification submitted, awaiting review" });
};

export const getKycStatus = async (req: AuthRequest, res: Response) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ message: "User not found" });

  res.json({
    basicVerificationStatus: user.basicVerificationStatus,
    basicRejectionReason: user.basicRejectionReason,
    basicFullName: user.basicFullName,
    basicPhone: user.basicPhone,
    basicCountry: user.basicCountry,
    basicAddress: user.basicAddress,
    advanceVerificationStatus: user.advanceVerificationStatus,
    advanceRejectionReason: user.advanceRejectionReason,
  });
};