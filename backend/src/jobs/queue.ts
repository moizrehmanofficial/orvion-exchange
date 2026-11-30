import { Queue, Worker, Job } from "bullmq";
import Redis from "ioredis";
import { completeTrade } from "./tradeCompletion.job";
import { expireDeposit } from "./depositExpiry.job";
import { autoApproveBasicKyc } from "./basicKycAutoApprove.job";
import { captureError } from "../config/sentry";

const connection = new Redis(process.env.REDIS_URL!, {
  maxRetriesPerRequest: null,
});

export const tradeQueue = new Queue("trade-completion", { connection });
export const depositExpiryQueue = new Queue("deposit-expiry", { connection });
export const basicKycQueue = new Queue("basic-kyc-auto-approve", { connection });

export const tradeWorker = new Worker(
  "trade-completion",
  async (job: Job) => {
    await completeTrade(job.data.orderId);
  },
  { connection }
);

export const depositExpiryWorker = new Worker(
  "deposit-expiry",
  async (job: Job) => {
    await expireDeposit(job.data.transactionId);
  },
  { connection }
);

export const basicKycWorker = new Worker(
  "basic-kyc-auto-approve",
  async (job: Job) => {
    await autoApproveBasicKyc(job.data.userId);
  },
  { connection }
);

tradeWorker.on("completed", (job) => {
  console.log(`Trade completed: order ${job.data.orderId}`);
});

tradeWorker.on("failed", (job, err) => {
  console.error(`Trade completion failed for order ${job?.data.orderId}:`, err);
  // This is critical: if the trade does not complete, the user's profit is never credited
  captureError(err, { jobType: "trade-completion", orderId: job?.data.orderId });
});

depositExpiryWorker.on("completed", (job) => {
  console.log(`Deposit expiry check done: transaction ${job.data.transactionId}`);
});

depositExpiryWorker.on("failed", (job, err) => {
  console.error(`Deposit expiry job failed for transaction ${job?.data.transactionId}:`, err);
  captureError(err, { jobType: "deposit-expiry", transactionId: job?.data.transactionId });
});

basicKycWorker.on("completed", (job) => {
  console.log(`Basic KYC auto-approved: user ${job.data.userId}`);
});

basicKycWorker.on("failed", (job, err) => {
  console.error(`Basic KYC auto-approve failed for user ${job?.data.userId}:`, err);
  captureError(err, { jobType: "basic-kyc-auto-approve", userId: job?.data.userId });
});