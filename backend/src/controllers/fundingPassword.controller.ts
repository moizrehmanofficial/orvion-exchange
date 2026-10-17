import { Response } from "express";
import bcrypt from "bcryptjs";
import { User } from "../models/user.model";
import { generateOtp, saveOtp, verifyOtp } from "../utils/otp";
import { sendOtpEmail } from "../services/email.service";
import { AuthRequest } from "../middleware/auth.middleware";

// Part D mein 6 karne ki salah di thi. Faisla hone par sirf ye number badlo
// (aur frontend ka "At least 4 characters" wala placeholder bhi).
const MIN_FUNDING_PASSWORD_LENGTH = 4;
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

  // $set/$unset saaf hai: purani lock saaf hoti hai, undefined-handling par bharosa nahi karna
  await User.findByIdAndUpdate(req.userId, {
    $set: {
      fundingPassword: hashed,
      fundingPasswordSetAt: new Date(),
      fundingPasswordFailedAttempts: 0,
    },
    $unset: { fundingPasswordLockedUntil: 1 },
  });

  res.json({ message: "Funding password set successfully" });
};