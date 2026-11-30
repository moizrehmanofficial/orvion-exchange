import { Response } from "express";
import bcrypt from "bcryptjs";
import { User } from "../models/user.model";
import { generateOtp, saveOtp, verifyOtp } from "../utils/otp";
import { sendOtpEmail } from "../services/email.service";
import { AuthRequest } from "../middleware/auth.middleware";

// Keep this in sync with the "At least 6 characters" placeholder on the frontend
const MIN_FUNDING_PASSWORD_LENGTH = 6;
const WITHDRAWAL_LOCK_HOURS = 24;
const MAX_FUNDING_PASSWORD_LENGTH = 64;

export const requestFundingPasswordOtp = async (req: AuthRequest, res: Response) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ message: "User not found" });

  const otp = generateOtp();
  await saveOtp("funding_password", req.userId!, otp);
  await sendOtpEmail(user.email, otp, "funding_password");

  res.json({ message: "OTP sent to your email" });
};

export const setFundingPassword = async (req: AuthRequest, res: Response) => {
  const { newPassword, otp } = req.body;

  if (
    typeof newPassword !== "string" ||
    newPassword.length < MIN_FUNDING_PASSWORD_LENGTH ||
    newPassword.length > MAX_FUNDING_PASSWORD_LENGTH
  ) {
    return res.status(400).json({
      message: `Funding password must be ${MIN_FUNDING_PASSWORD_LENGTH}-${MAX_FUNDING_PASSWORD_LENGTH} characters`,
    });
  }

  const isValid = await verifyOtp("funding_password", req.userId!, otp);
  if (!isValid) return res.status(400).json({ message: "Invalid or expired OTP" });

  const hashed = await bcrypt.hash(newPassword, 10);

  // Changing an existing funding password pauses withdrawals for 24 hours (first-time setup does not)
  const current = await User.findById(req.userId).select("+fundingPassword");
  const isChange = !!current?.fundingPassword;

  // Use $set/$unset explicitly so the old lockout is always cleared
  await User.findByIdAndUpdate(req.userId, {
    $set: {
      fundingPassword: hashed,
      fundingPasswordSetAt: new Date(),
      fundingPasswordFailedAttempts: 0,
      ...(isChange && { withdrawalsLockedUntil: new Date(Date.now() + WITHDRAWAL_LOCK_HOURS * 60 * 60 * 1000) }),
    },
    $unset: { fundingPasswordLockedUntil: 1 },
  });

  res.json({
    message: isChange
      ? `Funding password changed. For your security, withdrawals are paused for ${WITHDRAWAL_LOCK_HOURS} hours.`
      : "Funding password set successfully",
  });
};