// Balances are plain numbers (doubles). A bare $inc leaves tiny remainders such as
// 60.3 - 50.1 = 10.199999999999996: the user sees 10.20 but cannot withdraw 10.20.
// These pipeline stages add the change AND round to cents in one atomic update.

type BalanceField = "fundingBalance" | "tradingBalance";

export const addMoneyStage = (field: BalanceField, delta: number) => ({
  $set: {
    [field]: { $round: [{ $add: [{ $ifNull: [`$${field}`, 0] }, delta] }, 2] },
  },
});

// Mongoose 9 needs this flag to accept an update written as a pipeline (an array of stages)
export const PIPELINE = { updatePipeline: true } as const;
