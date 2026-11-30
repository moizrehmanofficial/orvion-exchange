export const WITHDRAWAL_FEE_PERCENT = 0.05;
export const TRANSFER_FEE_PERCENT_WITH_PENDING_VOLUME = 0.25;
export const COPY_TRADE_PROFIT_PERCENT = 0.01;
export const ESTIMATED_ROI_PERCENT = 0.68;
export const REFERRAL_BONUS_PERCENT = 0.05;
export const DEPOSIT_SHORTFALL_TOLERANCE_PERCENT = 0.02;
export const MIN_DEPOSIT = 50;
export const MAX_DEPOSIT = 100000;
export const MIN_WITHDRAWAL = 10;

export const roundMoney = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export interface WithdrawalFeeResult {
  fee: number;
  netAmount: number;
}

export const calculateWithdrawalFee = (amount: number): WithdrawalFeeResult => {
  if (amount <= 0) throw new Error("Amount must be positive");
  const fee = roundMoney(amount * WITHDRAWAL_FEE_PERCENT);
  return { fee, netAmount: roundMoney(amount - fee) };
};

export interface TransferResult {
  fee: number;
  netAmount: number;
}

export const calculateTransferFee = (
  direction: "funding_to_trading" | "trading_to_funding",
  amount: number,
  pendingVolumeRemaining: number
): TransferResult => {
  if (amount <= 0) throw new Error("Amount must be positive");

  if (direction === "funding_to_trading") {
    return { fee: 0, netAmount: amount };
  }

  const feePercent = pendingVolumeRemaining > 0 ? TRANSFER_FEE_PERCENT_WITH_PENDING_VOLUME : 0;
  const fee = roundMoney(amount * feePercent);
  return { fee, netAmount: roundMoney(amount - fee) };
};

export const calculateCopyTradeProfit = (tradingBalanceAtOpen: number): number => {
  if (tradingBalanceAtOpen < 0) throw new Error("Trading balance cannot be negative");
  return roundMoney(tradingBalanceAtOpen * COPY_TRADE_PROFIT_PERCENT);
};

export const calculateReferralBonus = (depositAmount: number): number => {
  if (depositAmount <= 0) throw new Error("Deposit amount must be positive");
  return roundMoney(depositAmount * REFERRAL_BONUS_PERCENT);
};

// The referral/welcome bonus is given only when the deposit amount is an exact
// multiple of $100 ($100, $200, $300, ... $1000, ...); any non-round amount
// (such as $150) does not qualify for the bonus
// export const isBonusEligibleAmount = (amount: number): boolean => amount % 100 === 0;

export const isDepositShortfallAcceptable = (payAmount: number, actuallyPaid: number): boolean => {
  if (payAmount <= 0) return false;
  const shortfallRatio = 1 - actuallyPaid / payAmount;
  // 1e-9: because of floating point, an exact 3% shortfall (1 - 97/100 = 0.030000000000000027) used to be rejected
  return shortfallRatio <= DEPOSIT_SHORTFALL_TOLERANCE_PERCENT + 1e-9;
};

export const calculateNewPendingVolume = (
  currentPendingVolume: number,
  profitAmount: number
): number => {
  return Math.max(0, currentPendingVolume - profitAmount);
};