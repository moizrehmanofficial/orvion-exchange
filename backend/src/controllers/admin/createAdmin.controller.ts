import { Response } from "express";
import bcrypt from "bcryptjs";
import { User } from "../../models/user.model";
import { logAdminAction } from "../../utils/logAdminAction";
import { disconnectUser } from "../../services/socket.service";
import { AuthRequest } from "../../middleware/auth.middleware";

const USERNAME_REGEX = /^[a-z0-9]{3,20}$/;

export const createAdmin = async (req: AuthRequest, res: Response) => {
  const { fullName, username, email, password, role } = req.body;

  // Sirf Main Admin hi naye admin accounts bana sakta hai
  const actingAdmin = await User.findById(req.userId);
  if (actingAdmin?.role !== "main_admin") {
    return res.status(403).json({ message: "Only Main Admin can create admin accounts" });
  }

  if (!fullName || !username || !email || !password) {
    return res.status(400).json({ message: "fullName, username, email and password are required" });
  }

  const cleanedUsername = username.toLowerCase().trim();
  if (!USERNAME_REGEX.test(cleanedUsername)) {
    return res.status(400).json({
      message: "Username must be 3-20 characters, lowercase letters and numbers only",
    });
  }

  if (!["sub_admin", "main_admin"].includes(role)) {
    return res.status(400).json({ message: "role must be sub_admin or main_admin" });
  }

  if (password.length < 8) {
    return res.status(400).json({ message: "Password must be at least 8 characters" });
  }

  const existingEmail = await User.findOne({ email: email.toLowerCase() });
  if (existingEmail) return res.status(400).json({ message: "Email is already in use" });

  const existingUsername = await User.findOne({ username: cleanedUsername });
  if (existingUsername) return res.status(400).json({ message: "Username is already taken" });

  const hashedPassword = await bcrypt.hash(password, 10);
  const referralCode = Math.random().toString(36).substring(2, 9).toUpperCase();

  const newAdmin = await User.create({
    fullName,
    username: cleanedUsername,
    email: email.toLowerCase(),
    password: hashedPassword,
    referralCode,
    role,
    isEmailVerified: true,
  });

  await logAdminAction(
    req.userId!,
    "create_admin",
    "User",
    newAdmin._id.toString(),
    `Created ${role}: ${fullName} (${email})`
  );

  res.json({
    message: "Admin account created",
    admin: {
      id: newAdmin._id,
      fullName: newAdmin.fullName,
      username: newAdmin.username,
      email: newAdmin.email,
      role: newAdmin.role,
    },
  });
};

// List of existing admins, taake Main Admin dekh sake kaun kaun admin hai
export const getAdmins = async (req: AuthRequest, res: Response) => {
  const admins = await User.find({ role: { $in: ["main_admin", "sub_admin"] } })
    .select("-password -fundingPassword")
    .sort({ createdAt: -1 });

  res.json(admins);
};

// Sub-admin ko demote/remove karna — sirf Main Admin
export const revokeAdmin = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;

  const actingAdmin = await User.findById(req.userId);
  if (actingAdmin?.role !== "main_admin") {
    return res.status(403).json({ message: "Only Main Admin can revoke admin access" });
  }

  const target = await User.findById(id);
  if (!target) return res.status(404).json({ message: "User not found" });

  if (target.role === "main_admin") {
    return res.status(400).json({ message: "Cannot revoke another Main Admin's access from here" });
  }

  if (target._id.toString() === req.userId) {
    return res.status(400).json({ message: "You cannot revoke your own access" });
  }

  target.role = "user";
  await target.save();
  // Drop the live connection so this person stops receiving admin events right away
  disconnectUser(id);

  await logAdminAction(req.userId!, "revoke_admin", "User", id, `${target.fullName} demoted to user`);

  res.json({ message: "Admin access revoked" });
};