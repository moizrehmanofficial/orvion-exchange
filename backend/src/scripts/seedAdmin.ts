import "../config/env";
import bcrypt from "bcryptjs";
import { connectDB } from "../config/db";
import { User } from "../models/user.model";
import mongoose from "mongoose";

const run = async () => {
  await connectDB();

  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  // No default password: the admin is only created when a strong password is set in .env
  if (!email || !password || password.length < 12) {
    console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters) in .env");
    process.exit(1);
  }

  const existing = await User.findOne({ email });
  if (existing) {
    console.log("Admin already exists:", email);
    process.exit(0);
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const referralCode = Math.random().toString(36).substring(2, 9).toUpperCase();

  await User.create({
    fullName: "Main Admin",
    email,
    password: hashedPassword,
    referralCode,
    role: "main_admin",
    isEmailVerified: true,
  });

  // Never print the password: terminal output often ends up in hosting logs
  console.log("Admin created:", email);
  await mongoose.disconnect();
  process.exit(0);
};

run();