import "../config/env";
import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { User } from "../models/user.model";

// One-time fix: rounds every stored balance to cents.
// Older code could leave values such as 10.199999999999996 that block a 10.20 withdrawal.
// Safe to run more than once.
const run = async () => {
  await connectDB();

  const round = (field: string) => ({ $round: [{ $ifNull: [`$${field}`, 0] }, 2] });
  const result = await User.updateMany(
    {},
    [
      {
        $set: {
          fundingBalance: round("fundingBalance"),
          tradingBalance: round("tradingBalance"),
          pendingVolumeRemaining: round("pendingVolumeRemaining"),
        },
      },
    ],
    { updatePipeline: true }
  );

  console.log(`Balances rounded. Users checked: ${result.matchedCount}, changed: ${result.modifiedCount}`);
  await mongoose.disconnect();
  process.exit(0);
};

run();
