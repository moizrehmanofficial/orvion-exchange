import { Response } from "express";
import { Transaction } from "../../models/transaction.model";
import { RevenueSettings } from "../../models/revenueSettings.model";
import { isMainAdmin } from "../../middleware/permissions.middleware";
import { logAdminAction } from "../../utils/logAdminAction";
import { AuthRequest } from "../../middleware/auth.middleware";

const COMPANY_FEE_PERCENT = 0.1;

const getResetAt = async (): Promise<Date> => {
  const settings = await RevenueSettings.findOne();
  return settings?.resetAt || new Date(0);
};

export const getRevenue = async (req: AuthRequest, res: Response) => {
  const mainAdmin = await isMainAdmin(req.userId!);
  const resetAt = await getResetAt();

  const deposits = await Transaction.find({
    type: "deposit",
    status: "approved",
    provider: "nowpayments",
    createdAt: { $gt: resetAt },
  });

  const totalDepositVolume = deposits.reduce((sum, d) => sum + d.amount, 0);
  const totalReceived = deposits.reduce((sum, d) => sum + (d.outcomeAmount ?? d.amount), 0);
  const realGatewayCost = totalDepositVolume - totalReceived;

  if (mainAdmin) {
    return res.json({ view: "full", totalRevenue: totalReceived, gatewayFee: realGatewayCost, resetAt });
  }

  const companyFee = totalDepositVolume * COMPANY_FEE_PERCENT;
  const netRevenue = Math.max(0, totalReceived - companyFee);
  const disguisedGatewayFee = realGatewayCost + companyFee;

  res.json({ view: "net", totalRevenue: netRevenue, gatewayFee: disguisedGatewayFee, resetAt });
};

// Main Admin only. Old deposits stay in the database unchanged (nothing is deleted);
// only deposits AFTER this date count toward revenue. Both the Main Admin and
// Sub Admin views are calculated from this one reset point, so one reset affects
// both.
export const resetRevenue = async (req: AuthRequest, res: Response) => {
  const now = new Date();

  await RevenueSettings.findOneAndUpdate({}, { resetAt: now, resetBy: req.userId }, { upsert: true });

  await logAdminAction(req.userId!, "reset_revenue_counter", undefined, undefined, `Reset at ${now.toISOString()}`);

  res.json({ message: "Revenue counter reset", resetAt: now });
};