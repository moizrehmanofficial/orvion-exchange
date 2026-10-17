import "../config/env";
import { connectDB } from "../config/db";
import { User } from "../models/user.model";
import mongoose from "mongoose";

const run = async () => {
  await connectDB();

  // +password zaroori hai — password field "select: false" hai, agar isay load
  // na karein to save() ke waqt "password required" wali validation error aayegi
  const users = await User.find({
    $or: [{ uid: { $exists: false } }, { uid: "" }, { uid: null }],
  }).select("+password");

  console.log(`Found ${users.length} users without a UID`);

  for (const user of users) {
    await user.save(); // pre('validate') hook khud UID generate kar dega
    console.log(`Backfilled UID for ${user.email}: ${user.uid}`);
  }

  console.log("Done");
  await mongoose.disconnect();
  process.exit(0);
};

run();