import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { User } from "../models/user.model";
import { Session } from "../models/session.model";
import { generateOtp, saveOtp, verifyOtp } from "../utils/otp";
import { sendOtpEmail } from "../services/email.service";
import {
  generateAccessToken,
  generateRefreshToken,
  generateTwoFAPendingToken,
  verifyRefreshToken,
} from "../utils/jwt";
import { AuthRequest } from "../middleware/auth.middleware";
import { refreshCookieOptions, clearRefreshCookieOptions } from "../utils/cookies";

const USERNAME_REGEX = /^[a-z0-9]{3,20}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Accept only a real string email. Objects such as {"$regex": ...} are rejected here
const cleanEmail = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 200 && EMAIL_REGEX.test(email) ? email : null;
};

export const requestRegisterOtp = async (req: Request, res: Response) => {
  const email = cleanEmail(req.body?.email);
  if (!email) return res.status(400).json({ message: "Enter a valid email" });

  const existing = await User.findOne({ email });
  if (existing) return res.status(400).json({ message: "Email is already registered" });

  const otp = generateOtp();
  await saveOtp("register", email, otp);
  await sendOtpEmail(email, otp, "register");

  res.json({ message: "OTP sent to your email" });
};

export const verifyAndRegister = async (req: Request, res: Response) => {
  const { otp, fullName, username, password, referralCode } = req.body;
  const email = cleanEmail(req.body?.email);

  if (!email) return res.status(400).json({ message: "Enter a valid email" });
  if (typeof username !== "string" || !USERNAME_REGEX.test(username)) {
    return res.status(400).json({
      message: "Username must be 3-20 characters, lowercase letters and numbers only",
    });
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 100) {
    return res.status(400).json({ message: "Password must be 8-100 characters" });
  }
  if (typeof fullName !== "string" || !fullName.trim() || fullName.length > 100) {
    return res.status(400).json({ message: "Invalid full name" });
  }
  if (referralCode !== undefined && referralCode !== null && typeof referralCode !== "string") {
    return res.status(400).json({ message: "Invalid referral code" });
  }

  const existingUsername = await User.findOne({ username });
  if (existingUsername) return res.status(400).json({ message: "Username is already taken" });

  // Check the OTP last, so a validation error above does not waste the user's OTP
  const isValid = await verifyOtp("register", email, otp);
  if (!isValid) return res.status(400).json({ message: "Invalid or expired OTP" });

  const hashedPassword = await bcrypt.hash(password, 10);
  const newReferralCode = Math.random().toString(36).substring(2, 9).toUpperCase();

  let referredBy: string | undefined;
  if (referralCode) {
    const referrer = await User.findOne({ referralCode: referralCode.toUpperCase() });
    if (referrer) {
      referredBy = referrer._id.toString();
    }
  }

  const user = await User.create({
    fullName,
    username,
    email,
    password: hashedPassword,
    referralCode: newReferralCode,
    referredBy,
    isEmailVerified: true,
  });

  const accessToken = generateAccessToken(user._id.toString());
  const refreshToken = generateRefreshToken(user._id.toString());
  await Session.findOneAndUpdate({ userId: user._id }, { refreshToken }, { upsert: true });

  res.cookie("refreshToken", refreshToken, refreshCookieOptions);
  res.json({
    message: "Registration successful",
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

export const login = async (req: Request, res: Response) => {
  const { identifier, password } = req.body;

  if (typeof identifier !== "string" || typeof password !== "string" || !identifier || !password) {
    return res.status(400).json({ message: "Email/username and password are required" });
  }

  const clean = identifier.toLowerCase().trim();
  const user = await User.findOne({ $or: [{ email: clean }, { username: clean }] }).select("+password");
  if (!user) return res.status(400).json({ message: "Invalid credentials" });

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) return res.status(400).json({ message: "Invalid credentials" });

  // Password sahi hone ke BAAD ban batao, warna koi bhi kisi ki ban-status check kar sakta hai
  if (user.isBanned) {
    return res.status(403).json({ message: "Your account has been suspended. Please contact support." });
  }

  if (user.isTwoFAEnabled) {
    const pendingToken = generateTwoFAPendingToken(user._id.toString());
    return res.json({ requiresTwoFA: true, pendingToken });
  }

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

export const requestPasswordResetOtp = async (req: Request, res: Response) => {
  const email = cleanEmail(req.body?.email);
  if (!email) return res.status(400).json({ message: "Enter a valid email" });

  const user = await User.findOne({ email });

  if (user) {
    const otp = generateOtp();
    await saveOtp("password_reset", email, otp);
    await sendOtpEmail(email, otp, "password_reset");
  }

  res.json({ message: "If this email is registered, an OTP has been sent" });
};

export const resetPassword = async (req: Request, res: Response) => {
  const { otp, newPassword } = req.body;
  const email = cleanEmail(req.body?.email);
  if (!email) return res.status(400).json({ message: "Enter a valid email" });

  if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 100) {
    return res.status(400).json({ message: "Password must be 8-100 characters" });
  }

  const isValid = await verifyOtp("password_reset", email, otp);
  if (!isValid) return res.status(400).json({ message: "Invalid or expired OTP" });

  const user = await User.findOne({ email });
  if (!user) return res.status(400).json({ message: "Invalid or expired OTP" });

  const hashedPassword = await bcrypt.hash(newPassword, 10);
  user.password = hashedPassword;
  // A reset through email pauses withdrawals for 24 hours, in case the email itself was compromised
  user.withdrawalsLockedUntil = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await user.save();

  await Session.deleteOne({ userId: user._id });

  res.json({ message: "Password reset successful. Please log in with your new password." });
};

// NEW: logged-in user apna login password badle — current password maang kar
// (Forgot-Password wale flow se alag: wahan OTP se identity confirm hoti hai
// kyunki user login nahi kar pa raha; yahan user already logged in hai, isliye
// current password se hi confirm kar lete hain — ye dono standard patterns hain)
export const changePassword = async (req: AuthRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body;

  if (typeof currentPassword !== "string" || typeof newPassword !== "string" || !currentPassword) {
    return res.status(400).json({ message: "currentPassword and newPassword are required" });
  }
  if (newPassword.length < 8 || newPassword.length > 100) {
    return res.status(400).json({ message: "New password must be 8-100 characters" });
  }

  const user = await User.findById(req.userId).select("+password");
  if (!user) return res.status(404).json({ message: "User not found" });

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) return res.status(400).json({ message: "Current password is incorrect" });

  user.password = await bcrypt.hash(newPassword, 10);
  await user.save();

  // Yahan bhi security requirement wahi hai — password change hote hi saare
  // OTHER sessions revoke ho jayein (current session zinda rakhte hain, warna
  // user apni hi request ke beech mein khud logout ho jayega)
  await Session.findOneAndUpdate(
    { userId: user._id },
    { refreshToken: req.cookies?.refreshToken || "" }
  );

  res.json({ message: "Password changed successfully" });
};

export const refresh = async (req: Request, res: Response) => {
  const token = req.cookies?.refreshToken;
  if (!token) return res.status(401).json({ message: "Refresh token not found" });

  try {
    const decoded = verifyRefreshToken(token);
    const session = await Session.findOne({ userId: decoded.userId });

    if (!session || session.refreshToken !== token) {
      return res.status(401).json({ message: "Session invalid, please log in again" });
    }

    const user = await User.findById(decoded.userId);
    if (!user || user.isBanned) {
      return res.status(401).json({ message: "Session invalid, please log in again" });
    }

    const newAccessToken = generateAccessToken(decoded.userId);
    res.json({
      accessToken: newAccessToken,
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
  } catch (error) {
    return res.status(401).json({ message: "Refresh token expired or invalid" });
  }
};

export const logout = async (req: Request, res: Response) => {
  const token = req.cookies?.refreshToken;
  if (token) {
    try {
      const decoded = verifyRefreshToken(token);
      await Session.deleteOne({ userId: decoded.userId });
    } catch {
      // token already invalid, nothing to do
    }
  }
  res.clearCookie("refreshToken", clearRefreshCookieOptions);
  res.json({ message: "Logged out successfully" });
};

export const getMe = async (req: any, res: Response) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ message: "User not found" });

  res.json({
    id: user._id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    fundingBalance: user.fundingBalance,
    tradingBalance: user.tradingBalance,
    referralCode: user.referralCode,
    role: user.role,
    isTwoFAEnabled: user.isTwoFAEnabled,
    hasDeposited: user.firstDepositBonusGiven,
    level: user.level,
    qualifyingReferralCount: user.qualifyingReferralCount,
    avatarKey: user.avatarKey || "d1",
  });
};