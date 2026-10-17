import { Transaction } from "../models/transaction.model";

export const expireDeposit = async (transactionId: string) => {
  const txn = await Transaction.findById(transactionId);

  if (!txn || txn.status !== "pending") return;

  txn.status = "rejected";
  txn.note = `${txn.note} | Expired - deposit window closed`;
  await txn.save();
};