import { Order } from "../models/order.model";
import { User } from "../models/user.model";
import { Transaction } from "../models/transaction.model";
import { runInTransaction } from "../utils/dbTransaction";
import { notify } from "../utils/notify";
import { emitToUser } from "../services/socket.service";
import { calculateNewPendingVolume, roundMoney } from "../utils/feeCalculations";

export const completeTrade = async (orderId: string) => {
  let updatedUserId: string | null = null;
  let updatedBalances: any = null;

  await runInTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session);

    if (!order || order.status !== "active") return;

    const user = await User.findById(order.userId).session(session);
    if (!user) {
      // The user was deleted: close the order so the sweep does not pick it up again
      order.status = "cancelled";
      order.closedAt = new Date();
      await order.save({ session });
      return;
    }

    user.tradingBalance = roundMoney((user.tradingBalance || 0) + order.profitAmount);
    user.pendingVolumeRemaining = roundMoney(
      calculateNewPendingVolume(user.pendingVolumeRemaining || 0, order.profitAmount)
    );
    await user.save({ session });

    order.status = "completed";
    order.closedAt = new Date();
    order.exitPrice = order.entryPrice * 1.001;
    await order.save({ session });

    await Transaction.create(
      [
        {
          userId: user._id,
          type: "trade_pnl",
          amount: order.profitAmount,
          fee: 0,
          netAmount: order.profitAmount,
          toWallet: "trading",
          note: `Copy trade profit - signal ${order.signalId}`,
        },
      ],
      { session }
    );

    updatedUserId = user._id.toString();
    updatedBalances = {
      fundingBalance: user.fundingBalance,
      tradingBalance: user.tradingBalance,
      pendingVolumeRemaining: user.pendingVolumeRemaining,
    };
  });

  if (updatedUserId && updatedBalances) {
    emitToUser(updatedUserId, "wallet:update", updatedBalances);
    emitToUser(updatedUserId, "order:completed", { orderId });
    await notify(updatedUserId, "Trade Completed", "Your copy-trade position has closed with profit", "trade");
  }
};