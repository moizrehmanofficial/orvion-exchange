import { Request, Response } from "express";
import { Transaction } from "../models/transaction.model";
import { createNowPayment, verifyIpnSignature, getPaymentStatus } from "../services/nowpayments.service";
import { creditDeposit, isFinalized } from "../services/depositCredit.service";
import { notify } from "../utils/notify";
import { notifyAdmins } from "../utils/notifyAdmins";
import { isDepositShortfallAcceptable, MIN_DEPOSIT, MAX_DEPOSIT } from "../utils/feeCalculations";
import { isValidAmount } from "../utils/validation";
import { depositExpiryQueue } from "../jobs/queue";
import { AuthRequest } from "../middleware/auth.middleware";

const DEPOSIT_EXPIRY_MINUTES = 60;

const NETWORK_FEE_ESTIMATE: Record<string, number> = { TRC20: 1, ERC20: 5, BEP20: 0.01 };

const buildDepositResponse = (txn: any) => ({
  message: "Deposit initiated",
  payAddress: txn.depositAddress,
  amount: txn.amount,
  estimatedNetworkFee: txn.estimatedNetworkFee,
  totalToSend: txn.payAmount,
  network: txn.network,
  currency: txn.currency,
  transactionId: txn._id,
  expiresAt: txn.expiresAt,
});

export const initiateDeposit = async (req: AuthRequest, res: Response) => {
  const { amount, network } = req.body;

  if (!isValidAmount(amount) || amount < MIN_DEPOSIT) {
    return res.status(400).json({ message: `Minimum deposit is $${MIN_DEPOSIT}` });
  }
  if (amount > MAX_DEPOSIT) {
    return res.status(400).json({ message: `Maximum deposit is $${MAX_DEPOSIT.toLocaleString()}` });
  }
  if (!network || !["TRC20", "ERC20", "BEP20"].includes(network)) {
    return res.status(400).json({ message: "Invalid network" });
  }

  const existingActive = await Transaction.findOne({
    userId: req.userId,
    type: "deposit",
    provider: "nowpayments",
    status: "pending",
    expiresAt: { $gt: new Date() },
  });

  if (existingActive) {
    return res.status(400).json({
      message: "You already have an active deposit request. Cancel it or wait for it to expire before starting a new one.",
      activeDeposit: buildDepositResponse(existingActive),
    });
  }

  const networkFee = NETWORK_FEE_ESTIMATE[network];
  const totalAmount = amount + networkFee;
  const expiresAt = new Date(Date.now() + DEPOSIT_EXPIRY_MINUTES * 60 * 1000);

  const txn = await Transaction.create({
    userId: req.userId,
    type: "deposit",
    amount,
    fee: 0,
    netAmount: amount,
    status: "pending",
    toWallet: "funding",
    provider: "nowpayments",
    network,
    currency: "USDT",
    estimatedNetworkFee: networkFee,
    expiresAt,
    note: `${network} deposit via NOWPayments`,
  });

  try {
    const payment = await createNowPayment({ totalAmount, orderId: txn._id.toString(), network });

    txn.providerPaymentId = payment.payment_id;
    txn.depositAddress = payment.pay_address;
    txn.payAmount = payment.pay_amount;
    await txn.save();

    await depositExpiryQueue.add(
      "expire-deposit",
      { transactionId: txn._id.toString() },
      { delay: DEPOSIT_EXPIRY_MINUTES * 60 * 1000 }
    );

    res.json(buildDepositResponse(txn));
  } catch (err: any) {
    console.error("NOWPayments createPayment failed:", err.response?.status, JSON.stringify(err.response?.data));

    txn.status = "rejected";
    txn.note = `${txn.note} | NOWPayments error: ${JSON.stringify(err.response?.data) || err.message}`;
    await txn.save();
    res.status(500).json({ message: "Failed to create payment, please try again" });
  }
};

export const getActiveDeposit = async (req: AuthRequest, res: Response) => {
  const activeDeposit = await Transaction.findOne({
    userId: req.userId,
    type: "deposit",
    provider: "nowpayments",
    status: "pending",
    expiresAt: { $gt: new Date() },
  });

  if (!activeDeposit) return res.json({ activeDeposit: null });
  res.json({ activeDeposit: buildDepositResponse(activeDeposit) });
};

export const cancelDeposit = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;

  // Atomic: sirf tab cancel hota hai jab status abhi bhi "pending" ho.
  // Agar usi lamhe webhook ne credit kar diya ho to ye null deta hai.
  const existing = await Transaction.findOne({ _id: id, userId: req.userId, type: "deposit", status: "pending" });
  if (!existing) {
    return res.status(400).json({ message: "This deposit cannot be cancelled" });
  }

  // Filter mein status: "pending" ki shart wahi hai, isliye race ke waqt bhi sirf ek jeet'ta hai
  const cancelled = await Transaction.findOneAndUpdate(
    { _id: id, userId: req.userId, type: "deposit", status: "pending" },
    { $set: { status: "rejected", note: `${existing.note || ""} | Cancelled by user` } },
    { new: true }
  );

  if (!cancelled) {
    return res.status(400).json({ message: "This deposit cannot be cancelled" });
  }

  res.json({ message: "Deposit cancelled" });
};

const resolvePaymentStatus = async (
  txn: any,
  paymentStatus: string,
  actuallyPaid: number,
  payAmount: number,
  outcomeAmount?: number
) => {
  if (isFinalized(txn)) return;

  // Poora document save nahi: sirf ye fields $set, taake webhook aur polling ek doosre ka status overwrite na karein
  const fields: Record<string, number> = {};
  if (actuallyPaid !== undefined) fields.actuallyPaid = actuallyPaid;
  if (outcomeAmount !== undefined) fields.outcomeAmount = outcomeAmount;
  if (Object.keys(fields).length > 0) await Transaction.updateOne({ _id: txn._id }, { $set: fields });

  const id = txn._id.toString();

  if (paymentStatus === "finished" || paymentStatus === "confirmed") {
    await creditDeposit(id, { resolution: "auto" });
  } else if (paymentStatus === "partially_paid") {
    if (isDepositShortfallAcceptable(payAmount, actuallyPaid)) {
      await creditDeposit(id, { resolution: "auto" });
    } else {
      // Sirf pending -> underpaid, aur sirf ek dafa. Dobara aaye to null milta hai aur notification spam nahi hota.
      const flagged = await Transaction.findOneAndUpdate(
        { _id: txn._id, status: "pending" },
        { $set: { status: "underpaid", note: `${txn.note || ""} | Underpaid: received ${actuallyPaid} of ${payAmount}` } },
        { new: true }
      );

      if (flagged) {
        await notify(
          txn.userId,
          "Deposit Under Review",
          "We received less than the requested amount. Our team is reviewing it and will update your balance soon.",
          "deposit"
        );
        await notifyAdmins(
          "Underpaid Deposit",
          `A $${txn.amount.toFixed(2)} deposit received only ${actuallyPaid} USDT. Review required.`,
          "deposit",
          "/admin/deposits",
          { mainAdminOnly: true }
        );
      }
    }
  } else if (paymentStatus === "failed" || paymentStatus === "expired") {
    // Sirf pending ko reject karo. underpaid ko kabhi nahi, admin decide karega.
    const rejected = await Transaction.findOneAndUpdate(
      { _id: txn._id, status: "pending" },
      { $set: { status: "rejected", note: `${txn.note || ""} | Status: ${paymentStatus}` } },
      { new: true }
    );
    if (rejected) await notify(txn.userId, "Deposit Failed", "Your deposit could not be completed", "deposit");
  }
};

export const nowPaymentsWebhook = async (req: Request, res: Response) => {
  if (process.env.NODE_ENV !== "production") {
    console.log("=== NOWPayments Webhook Received ===");
    console.log(JSON.stringify(req.body, null, 2));
  }

  const signature = req.headers["x-nowpayments-sig"] as string;
  const rawBody = (req as any).rawBody;

  if (!signature || !rawBody || !verifyIpnSignature(rawBody, signature)) {
    console.error("Invalid NOWPayments webhook signature — rejecting");
    return res.status(401).json({ message: "Invalid signature" });
  }

  const { payment_id, payment_status, actually_paid, pay_amount, outcome_amount } = req.body;

  const txn = await Transaction.findOne({ providerPaymentId: String(payment_id ?? "") });
  if (!txn) {
    console.error(`Webhook for unknown payment_id: ${payment_id}`);
    return res.status(200).json({ message: "Unknown payment, ignoring" });
  }

  if (isFinalized(txn)) {
    // User ne cancel kiya lekin payment phir bhi bhej di: paisa aa gaya, credit nahi hua.
    // Silent ignore nahi karna, Main Admin ko ek dafa batao.
    const paidOnCancelled =
      txn.status === "rejected" &&
      payment_status === "finished" &&
      !txn.note?.includes("[paid-after-cancel alerted]");

    if (paidOnCancelled) {
      txn.note = `${txn.note} | [paid-after-cancel alerted]`;
      await txn.save();
      await notifyAdmins(
        "Payment Received On Cancelled Deposit",
        `A cancelled $${txn.amount.toFixed(2)} deposit request received ${actually_paid} USDT. Review and credit manually if valid.`,
        "deposit",
        "/admin/users",
        { mainAdminOnly: true }
      );
    }
    return res.status(200).json({ message: "Already processed" });
  }

  await resolvePaymentStatus(txn, payment_status, actually_paid, pay_amount, outcome_amount);
  res.status(200).json({ message: "Webhook processed" });
};

export const getMyDeposits = async (req: AuthRequest, res: Response) => {
  const deposits = await Transaction.find({ userId: req.userId, type: "deposit" })
    .sort({ createdAt: -1 })
    .limit(100);
  res.json(deposits);
};

export const getDepositStatus = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const txn = await Transaction.findOne({ _id: id, userId: req.userId, type: "deposit" });
  if (!txn) return res.status(404).json({ message: "Deposit not found" });

  const shouldCheck =
    txn.status === "pending" &&
    txn.providerPaymentId &&
    (!txn.lastStatusCheckAt || Date.now() - txn.lastStatusCheckAt.getTime() > 10000);

  if (shouldCheck) {
    try {
      await Transaction.updateOne({ _id: txn._id }, { $set: { lastStatusCheckAt: new Date() } });

      const live = await getPaymentStatus(txn.providerPaymentId!);
      await resolvePaymentStatus(txn, live.payment_status, live.actually_paid, live.pay_amount, live.outcome_amount);
    } catch (err: any) {
      console.error("Active status check failed:", err.response?.data || err.message);
    }
  }

  const fresh = await Transaction.findById(id);
  res.json({
    status: fresh!.status,
    amount: fresh!.amount,
    requestedAmount: fresh!.requestedAmount,
    createdAt: fresh!.createdAt,
  });
};