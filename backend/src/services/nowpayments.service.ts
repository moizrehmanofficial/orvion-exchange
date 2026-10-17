import axios from "axios";
import crypto from "crypto";

const NOWPAYMENTS_BASE_URL = "https://api.nowpayments.io/v1";

const client = axios.create({
  baseURL: NOWPAYMENTS_BASE_URL,
  headers: { "x-api-key": process.env.NOWPAYMENTS_API_KEY },
});

interface CreatePaymentParams {
  totalAmount: number;
  orderId: string;
  network: "TRC20" | "ERC20" | "BEP20";
}

const NETWORK_TO_CURRENCY: Record<string, string> = {
  TRC20: "usdttrc20",
  ERC20: "usdterc20",
  BEP20: "usdtbsc",
};

export const createNowPayment = async ({ totalAmount, orderId, network }: CreatePaymentParams) => {
  const currency = NETWORK_TO_CURRENCY[network];

  const response = await client.post("/payment", {
    price_amount: totalAmount,
    price_currency: currency,
    pay_currency: currency,
    order_id: orderId,
    ipn_callback_url: process.env.NOWPAYMENTS_IPN_CALLBACK_URL,
    is_fee_paid_by_user: false,
  });

  return response.data;
};

// NEW: seedha NOWPayments se current status poocho — webhook fail ho jaye
// (ngrok down, signature masla, ya koi bhi wajah) to bhi ye system ko self-healing banata hai
export const getPaymentStatus = async (paymentId: string) => {
  const response = await client.get(`/payment/${paymentId}`);
  return response.data; // { payment_status, actually_paid, pay_amount, price_amount, ... }
};

export const verifyIpnSignature = (rawBody: string, signature: string): boolean => {
  if (!process.env.NOWPAYMENTS_IPN_SECRET) {
    console.error("NOWPAYMENTS_IPN_SECRET is missing from .env!");
    return false;
  }

  const sortedBody = JSON.stringify(sortObjectKeys(JSON.parse(rawBody)));
  const hmac = crypto
    .createHmac("sha512", process.env.NOWPAYMENTS_IPN_SECRET)
    .update(sortedBody)
    .digest("hex");

  const a = Buffer.from(hmac, "utf8");
  const b = Buffer.from(String(signature || ""), "utf8");
  const isValid = a.length === b.length && crypto.timingSafeEqual(a, b);

  if (!isValid) {
    console.error("=== IPN Signature Mismatch ===");
    console.error("Expected (calculated):", hmac);
    console.error("Received (from header):", signature);
  }

  return isValid;
};

const sortObjectKeys = (obj: any): any => {
  if (Array.isArray(obj)) return obj.map(sortObjectKeys);
  if (obj !== null && typeof obj === "object") {
    return Object.keys(obj)
      .sort()
      .reduce((result: any, key) => {
        result[key] = sortObjectKeys(obj[key]);
        return result;
      }, {});
  }
  return obj;
};