import { Queue, Worker } from "bullmq";
import Redis from "ioredis";
import { Order } from "../models/order.model";
import { Transaction } from "../models/transaction.model";
import { completeTrade } from "./tradeCompletion.job";
import { expireDeposit } from "./depositExpiry.job";
import { autoApproveBasicKyc } from "./basicKycAutoApprove.job";
import { User } from "../models/user.model";
import { captureError } from "../config/sentry";

const connection = new Redis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });

export const maintenanceQueue = new Queue("maintenance", { connection });

export const maintenanceWorker = new Worker(
  "maintenance",
  async () => {
    const now = new Date();

    // Trades whose end time has passed but whose delayed job did not run
    const overdueOrders = await Order.find({
      status: "active",
      expiresAt: { $lt: new Date(now.getTime() - 30_000) },
    })
      .sort({ expiresAt: 1 })
      .select("_id")
      .limit(200);

    for (const o of overdueOrders) {
      try {
        await completeTrade(o._id.toString());
      } catch (err) {
        captureError(err, { jobType: "sweep-trade", orderId: o._id.toString() });
      }
    }

    // Deposits that have expired but are still pending
    const staleDeposits = await Transaction.find({
      type: "deposit",
      status: "pending",
      expiresAt: { $lt: now },
    })
      .select("_id")
      .limit(200);

    for (const t of staleDeposits) {
      try {
        await expireDeposit(t._id.toString());
      } catch (err) {
        captureError(err, { jobType: "sweep-deposit", transactionId: t._id.toString() });
      }
    }

    // Basic KYC is approved automatically after 1 minute. If that delayed job was lost
    // (Redis restart etc.), the user would stay "pending" forever, so the sweep approves it.
    const stuckBasicKyc = await User.find({
      basicVerificationStatus: "pending",
      basicSubmittedAt: { $lt: new Date(now.getTime() - 3 * 60_000) },
    })
      .select("_id")
      .limit(200);

    for (const u of stuckBasicKyc) {
      try {
        await autoApproveBasicKyc(u._id.toString());
      } catch (err) {
        captureError(err, { jobType: "sweep-basic-kyc", userId: u._id.toString() });
      }
    }
  },
  { connection }
);

maintenanceWorker.on("failed", (_job, err) => captureError(err, { jobType: "maintenance-sweep" }));

maintenanceQueue
  .upsertJobScheduler("sweep", { every: 60_000 }, { name: "sweep" })
  .catch((err) => captureError(err, { jobType: "maintenance-schedule" }));