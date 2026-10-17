import {
  MIN_DEPOSIT,
  MAX_DEPOSIT,
  MIN_WITHDRAWAL,
  roundMoney,
  calculateWithdrawalFee,
  calculateTransferFee,
  calculateCopyTradeProfit,
  calculateReferralBonus,
  isDepositShortfallAcceptable,
  calculateNewPendingVolume,
} from "./feeCalculations";

describe("business-rule constants", () => {
  it("keeps the agreed limits", () => {
    expect(MIN_DEPOSIT).toBe(50);
    expect(MAX_DEPOSIT).toBe(100000);
    expect(MIN_WITHDRAWAL).toBe(10);
  });
});

describe("roundMoney", () => {
  it("rounds to 2 decimals", () => {
    expect(roundMoney(1.234)).toBe(1.23);
    expect(roundMoney(1.236)).toBe(1.24);
    expect(roundMoney(24.9975)).toBe(25);
  });

  it("cleans floating point noise", () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(10)).toBe(10);
  });
});

describe("calculateWithdrawalFee", () => {
  it("takes 5%", () => {
    expect(calculateWithdrawalFee(100)).toEqual({ fee: 5, netAmount: 95 });
    expect(calculateWithdrawalFee(1000)).toEqual({ fee: 50, netAmount: 950 });
    expect(calculateWithdrawalFee(10)).toEqual({ fee: 0.5, netAmount: 9.5 });
  });

  it("rounds to cents", () => {
    expect(calculateWithdrawalFee(12.34)).toEqual({ fee: 0.62, netAmount: 11.72 });
  });

  it("fee + net always equals the amount", () => {
    for (const amount of [10, 12.34, 33.33, 99.99, 250, 1234.56]) {
      const { fee, netAmount } = calculateWithdrawalFee(amount);
      expect(fee + netAmount).toBeCloseTo(amount, 2);
    }
  });

  it("rejects zero and negative amounts", () => {
    expect(() => calculateWithdrawalFee(0)).toThrow("Amount must be positive");
    expect(() => calculateWithdrawalFee(-5)).toThrow("Amount must be positive");
  });
});

describe("calculateTransferFee", () => {
  it("funding to trading is always free", () => {
    expect(calculateTransferFee("funding_to_trading", 100, 0)).toEqual({ fee: 0, netAmount: 100 });
    expect(calculateTransferFee("funding_to_trading", 100, 500)).toEqual({ fee: 0, netAmount: 100 });
  });

  it("trading to funding is free when no pending volume remains", () => {
    expect(calculateTransferFee("trading_to_funding", 100, 0)).toEqual({ fee: 0, netAmount: 100 });
  });

  it("trading to funding costs 25% while pending volume remains", () => {
    expect(calculateTransferFee("trading_to_funding", 100, 1)).toEqual({ fee: 25, netAmount: 75 });
    expect(calculateTransferFee("trading_to_funding", 200, 500)).toEqual({ fee: 50, netAmount: 150 });
  });

  it("keeps cents clean", () => {
    expect(calculateTransferFee("trading_to_funding", 33.33, 100)).toEqual({ fee: 8.33, netAmount: 25 });
  });

  it("fee + net always equals the amount", () => {
    for (const amount of [10, 12.34, 33.33, 99.99, 250, 1234.56]) {
      const { fee, netAmount } = calculateTransferFee("trading_to_funding", amount, 100);
      expect(fee + netAmount).toBeCloseTo(amount, 2);
    }
  });

  it("rejects zero and negative amounts", () => {
    expect(() => calculateTransferFee("trading_to_funding", 0, 0)).toThrow("Amount must be positive");
    expect(() => calculateTransferFee("funding_to_trading", -1, 0)).toThrow("Amount must be positive");
  });
});

describe("calculateCopyTradeProfit", () => {
  it("is 1% of the trading balance", () => {
    expect(calculateCopyTradeProfit(1000)).toBe(10);
    expect(calculateCopyTradeProfit(0)).toBe(0);
  });

  it("rounds to cents", () => {
    expect(calculateCopyTradeProfit(103.07)).toBe(1.03);
  });

  it("rejects a negative balance", () => {
    expect(() => calculateCopyTradeProfit(-1)).toThrow("Trading balance cannot be negative");
  });
});

describe("calculateReferralBonus", () => {
  it("is 5% of the deposit, for any amount", () => {
    expect(calculateReferralBonus(100)).toBe(5);
    expect(calculateReferralBonus(50)).toBe(2.5);
    expect(calculateReferralBonus(55)).toBe(2.75);
  });

  it("rejects zero and negative deposits", () => {
    expect(() => calculateReferralBonus(0)).toThrow("Deposit amount must be positive");
    expect(() => calculateReferralBonus(-10)).toThrow("Deposit amount must be positive");
  });
});

describe("isDepositShortfallAcceptable (2% tolerance)", () => {
  it("accepts a full or over payment", () => {
    expect(isDepositShortfallAcceptable(100, 100)).toBe(true);
    expect(isDepositShortfallAcceptable(100, 105)).toBe(true);
  });

  it("accepts a small shortfall", () => {
    expect(isDepositShortfallAcceptable(100, 99)).toBe(true);
    expect(isDepositShortfallAcceptable(100, 98)).toBe(true);
  });

  it("rejects a shortfall bigger than 2%", () => {
    expect(isDepositShortfallAcceptable(100, 97)).toBe(false);
    expect(isDepositShortfallAcceptable(100, 97.9)).toBe(false);
    expect(isDepositShortfallAcceptable(100, 96)).toBe(false);
    expect(isDepositShortfallAcceptable(100, 50)).toBe(false);
    expect(isDepositShortfallAcceptable(100, 0)).toBe(false);
  });

  it("accepts exactly 2% (boundary)", () => {
    expect(isDepositShortfallAcceptable(100, 98)).toBe(true);
  });

  it("rejects a non-positive expected amount", () => {
    expect(isDepositShortfallAcceptable(0, 10)).toBe(false);
    expect(isDepositShortfallAcceptable(-5, 10)).toBe(false);
  });
});

describe("calculateNewPendingVolume", () => {
  it("reduces pending volume by the profit", () => {
    expect(calculateNewPendingVolume(500, 100)).toBe(400);
    expect(calculateNewPendingVolume(500, 0)).toBe(500);
  });

  it("never goes below zero", () => {
    expect(calculateNewPendingVolume(50, 100)).toBe(0);
    expect(calculateNewPendingVolume(0, 10)).toBe(0);
  });
});