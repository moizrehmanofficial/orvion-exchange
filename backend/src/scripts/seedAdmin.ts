import "../config/env";
import bcrypt from "bcryptjs";
import { connectDB } from "../config/db";
import { User } from "../models/user.model";
import mongoose from "mongoose";

const run = async () => {
  await connectDB();

  const email = process.env.ADMIN_EMAIL || "admin@copytrade.com";
  const password = process.env.ADMIN_PASSWORD || "admin1234";

  const existing = await User.findOne({ email });
  if (existing) {
    console.log("Admin pehle se bana hua hai:", email);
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

  console.log("Admin ban gaya! Email:", email, "Password:", password);
  await mongoose.disconnect();
  process.exit(0);
};

run();