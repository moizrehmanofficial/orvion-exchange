import { Queue, Worker } from "bullmq";
import Redis from "ioredis";
import { Order } from "../models/order.model";
import { Transaction } from "../models/transaction.model";
import { completeTrade } from "./tradeCompletion.job";
import { expireDeposit } from "./depositExpiry.job";
import { captureError } from "../config/sentry";

const connection = new Redis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });

export const maintenanceQueue = new Queue("maintenance", { connection });

export const maintenanceWorker = new Worker(
  "maintenance",
  async () => {
    const now = new Date();

    // Jo trades khatam hone ka waqt guzar chuka lekin delayed job nahi chala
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

    // Jo deposits expire ho chuke lekin ab tak pending hain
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
  },
  { connection }
);

maintenanceWorker.on("failed", (_job, err) => captureError(err, { jobType: "maintenance-sweep" }));

maintenanceQueue
  .upsertJobScheduler("sweep", { every: 60_000 }, { name: "sweep" })
  .catch((err) => captureError(err, { jobType: "maintenance-schedule" }));