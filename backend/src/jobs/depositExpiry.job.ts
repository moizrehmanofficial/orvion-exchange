import { Transaction } from "../models/transaction.model";

export const expireDeposit = async (transactionId: string) => {
  const txn = await Transaction.findOne({ _id: transactionId, status: "pending" }).select("note");
  if (!txn) return;

  // Atomic: only a deposit that is STILL pending gets expired. If the webhook credits it
  // at the same moment, this update matches nothing and the credit is never overwritten.
  await Transaction.updateOne(
    { _id: transactionId, status: "pending" },
    { $set: { status: "rejected", note: `${txn.note || ""} | Expired - deposit window closed` } }
  );
};
