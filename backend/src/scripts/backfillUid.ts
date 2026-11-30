import "../config/env";
import { connectDB } from "../config/db";
import { User } from "../models/user.model";
import mongoose from "mongoose";

const run = async () => {
  await connectDB();

  // +password is required: the password field is "select: false", and if it is not
  // loaded, save() fails with the "password required" validation error
  const users = await User.find({
    $or: [{ uid: { $exists: false } }, { uid: "" }, { uid: null }],
  }).select("+password");

  console.log(`Found ${users.length} users without a UID`);

  for (const user of users) {
    await user.save(); // the pre('validate') hook generates the UID
    console.log(`Backfilled UID for ${user.email}: ${user.uid}`);
  }

  console.log("Done");
  await mongoose.disconnect();
  process.exit(0);
};

run();