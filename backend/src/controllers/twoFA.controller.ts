import { Response } from "express";
import { generateSecret, verify, generateURI } from "otplib";
import { User } from "../models/user.model";
import { generateAccessToken, generateRefreshToken } from "../utils/jwt";
import { Session } from "../models/session.model";
import { AuthRequest } from "../middleware/auth.middleware";
import { refreshCookieOptions } from "../utils/cookies";
import { checkTotpCode } from "../utils/totp";
import { encryptSecret, decryptSecret } from "../utils/secretBox";
import bcrypt from "bcryptjs";

// epochTolerance allows a small clock difference between the server and Google Authenticator
// (common on VMs and dev machines): up to ±60 seconds of drift
// still accepts a valid code
const VERIFY_OPTIONS = { epochTolerance: 60 };

export const setupTwoFA = async (req: AuthRequest, res: Response) => {
  const { password } = req.body || {};
  if (typeof password !== "string" || !password) {
    return res.status(400).json({ message: "Enter your login password" });
  }

  const user = await User.findById(req.userId).select("+password");
  if (!user) return res.status(404).json({ message: "User not found" });

  if (user.isTwoFAEnabled) {
    return res.status(400).json({ message: "2FA is already enabled" });
  }

  // Only the account owner can bind an authenticator, not someone holding a stolen session
  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) return res.status(400).json({ message: "Incorrect password" });

  const secret = generateSecret();
  const otpauthUrl = generateURI({
    secret,
    issuer: "Orvion Exchange",
    label: user.email,
  });

  user.twoFASecret = encryptSecret(secret);
  await user.save();

  res.json({ otpauthUrl, secret });
};

export const enableTwoFA = async (req: AuthRequest, res: Response) => {
  const { code } = req.body;
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ message: "Enter the 6-digit code" });
  }

  const user = await User.findById(req.userId).select("+twoFASecret");
  if (!user || !user.twoFASecret) {
    return res.status(400).json({ message: "Please start 2FA setup first" });
  }
  if (user.isTwoFAEnabled) {
    return res.status(400).json({ message: "2FA is already enabled" });
  }

  const result = await verify({ token: code, secret: decryptSecret(user.twoFASecret), ...VERIFY_OPTIONS });
  if (!result.valid) return res.status(400).json({ message: "Invalid code, please try again" });

  user.isTwoFAEnabled = true;
  await user.save();

  res.json({ message: "2FA has been enabled on your account" });
};

export const disableTwoFA = async (req: AuthRequest, res: Response) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ message: "code is required" });

  const user = await User.findById(req.userId).select("+twoFASecret");
  if (!user || !user.isTwoFAEnabled || !user.twoFASecret) {
    return res.status(400).json({ message: "2FA is not enabled" });
  }

  const codeOk = await checkTotpCode(user._id.toString(), decryptSecret(user.twoFASecret), code);
  if (!codeOk) return res.status(400).json({ message: "Invalid or already used code" });

  user.isTwoFAEnabled = false;
  user.twoFASecret = undefined;
  await user.save();

  res.json({ message: "2FA has been disabled" });
};

export const verifyLoginTwoFA = async (req: AuthRequest, res: Response) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ message: "code is required" });

  const user = await User.findById(req.userId).select("+twoFASecret");
  if (!user || !user.isTwoFAEnabled || !user.twoFASecret) {
    return res.status(400).json({ message: "2FA is not set up correctly for this account" });
  }

  if (user.isBanned) {
    return res.status(403).json({ message: "Your account has been suspended. Please contact support." });
  }

  const codeOk = await checkTotpCode(user._id.toString(), decryptSecret(user.twoFASecret), code);
  if (!codeOk) return res.status(400).json({ message: "Invalid or already used code" });

  const accessToken = generateAccessToken(user._id.toString());
  const refreshToken = generateRefreshToken(user._id.toString());
  await Session.findOneAndUpdate({ userId: user._id }, { refreshToken }, { upsert: true });

  res.cookie("refreshToken", refreshToken, refreshCookieOptions);
  res.json({
    message: "Login successful",
    accessToken,
    user: {
      id: user._id,
      fullName: user.fullName,
      username: user.username,
      email: user.email,
      referralCode: user.referralCode,
      fundingBalance: user.fundingBalance,
      tradingBalance: user.tradingBalance,
      role: user.role,
    },
  });
};