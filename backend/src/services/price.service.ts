import { redisClient } from "../config/redis";

export const SUPPORTED_COINS = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "ADAUSDT"];

export const getPrice = async (coin: string): Promise<number> => {
  const cacheKey = `price:${coin}`;
  const cached = await redisClient.get(cacheKey);
  if (cached) return parseFloat(cached);

  const response = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${coin}`);
  const data = await response.json();
  const price = parseFloat(data.price);

  if (!price) throw new Error("Price fetch nahi ho saka");

  await redisClient.set(cacheKey, price.toString(), "EX", 30);
  return price;
};

export const getPriceWithChange = async (
  coin: string
): Promise<{ price: number; change24h: number }> => {
  const cacheKey = `price_full:${coin}`;
  const cached = await redisClient.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const response = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${coin}`);
  const data = await response.json();

  const result = {
    price: parseFloat(data.lastPrice),
    change24h: parseFloat(data.priceChangePercent),
  };

  await redisClient.set(cacheKey, JSON.stringify(result), "EX", 30);
  return result;
};

export interface OrderBookLevel {
  price: number;
  quantity: number;
}

export interface OrderBookData {
  bids: OrderBookLevel[]; // green — buy orders, highest price pehle
  asks: OrderBookLevel[]; // red — sell orders, lowest price pehle
}

// Binance ka public "depth" (order book) endpoint — koi auth nahi chahiye, same
// data jo Binance app khud dikhata hai. 2 second cache — order book bohot fast
// badalta hai, lekin itni fast refresh humein nahi chahiye
export const getOrderBook = async (coin: string, levels = 10): Promise<OrderBookData> => {
  const cacheKey = `orderbook:${coin}`;
  const cached = await redisClient.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const response = await fetch(
    `https://api.binance.com/api/v3/depth?symbol=${coin}&limit=${levels}`
  );
  const data = await response.json();

  const result: OrderBookData = {
    bids: (data.bids || []).map(([price, qty]: [string, string]) => ({
      price: parseFloat(price),
      quantity: parseFloat(qty),
    })),
    asks: (data.asks || []).map(([price, qty]: [string, string]) => ({
      price: parseFloat(price),
      quantity: parseFloat(qty),
    })),
  };

  await redisClient.set(cacheKey, JSON.stringify(result), "EX", 1); // minimum useful cache — Binance rate-limit ke against safe
  return result;
};