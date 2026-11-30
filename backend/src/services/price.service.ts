import { redisClient } from "../config/redis";
import { HttpError } from "../utils/httpError";

export const SUPPORTED_COINS = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "ADAUSDT"];

// Binance blocks some countries and cloud regions (for example US servers return HTTP 451).
// data-api.binance.vision is Binance's public market-data mirror with the same API,
// and CoinGecko is the last fallback for prices.
const BINANCE_HOSTS = ["https://api.binance.com", "https://data-api.binance.vision"];

const COINGECKO_IDS: Record<string, string> = {
  BTCUSDT: "bitcoin",
  ETHUSDT: "ethereum",
  BNBUSDT: "binancecoin",
  SOLUSDT: "solana",
  XRPUSDT: "ripple",
  ADAUSDT: "cardano",
};

const REQUEST_TIMEOUT_MS = 5000;
const PRICE_CACHE_SECONDS = 30;
// If every source is down, a price up to 15 minutes old is still accepted
const LAST_KNOWN_MAX_AGE_MS = 15 * 60 * 1000;

const assertSupported = (coin: string) => {
  if (!SUPPORTED_COINS.includes(coin)) throw new HttpError(400, "Unsupported coin");
};

const fetchJson = async (url: string): Promise<any> => {
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`);
  return response.json();
};

// Tries each Binance host in order and returns the first valid answer
const fromBinance = async <T>(path: string, parse: (data: any) => T | null): Promise<T | null> => {
  for (const host of BINANCE_HOSTS) {
    try {
      const parsed = parse(await fetchJson(`${host}${path}`));
      if (parsed !== null) return parsed;
    } catch (err) {
      console.warn(`Price source failed: ${host}${path}`, (err as Error).message);
    }
  }
  return null;
};

const fromCoinGecko = async (coin: string): Promise<{ price: number; change24h: number } | null> => {
  const id = COINGECKO_IDS[coin];
  if (!id) return null;
  try {
    const data = await fetchJson(
      `https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd&include_24hr_change=true`
    );
    const price = Number(data?.[id]?.usd);
    if (!price) return null;
    return { price, change24h: Number(data[id].usd_24h_change) || 0 };
  } catch (err) {
    console.warn(`Price source failed: CoinGecko ${coin}`, (err as Error).message);
    return null;
  }
};

const rememberLastKnown = (coin: string, price: number) =>
  redisClient.set(`price_last:${coin}`, JSON.stringify({ price, at: Date.now() }), "EX", 24 * 60 * 60);

const readLastKnown = async (coin: string): Promise<number | null> => {
  const raw = await redisClient.get(`price_last:${coin}`);
  if (!raw) return null;
  const { price, at } = JSON.parse(raw);
  return Date.now() - at <= LAST_KNOWN_MAX_AGE_MS ? price : null;
};

export const getPrice = async (coin: string): Promise<number> => {
  assertSupported(coin);

  const cacheKey = `price:${coin}`;
  const cached = await redisClient.get(cacheKey);
  if (cached) return parseFloat(cached);

  let price = await fromBinance(`/api/v3/ticker/price?symbol=${coin}`, (d) => parseFloat(d?.price) || null);
  if (!price) price = (await fromCoinGecko(coin))?.price ?? null;

  if (price) {
    await redisClient.set(cacheKey, price.toString(), "EX", PRICE_CACHE_SECONDS);
    await rememberLastKnown(coin, price);
    return price;
  }

  const lastKnown = await readLastKnown(coin);
  if (lastKnown) return lastKnown;

  throw new HttpError(503, "Live price is unavailable right now. Please try again in a minute.");
};

export const getPriceWithChange = async (coin: string): Promise<{ price: number; change24h: number }> => {
  assertSupported(coin);

  const cacheKey = `price_full:${coin}`;
  const cached = await redisClient.get(cacheKey);
  if (cached) return JSON.parse(cached);

  let result = await fromBinance(`/api/v3/ticker/24hr?symbol=${coin}`, (d) => {
    const price = parseFloat(d?.lastPrice);
    return price ? { price, change24h: parseFloat(d.priceChangePercent) || 0 } : null;
  });
  if (!result) result = await fromCoinGecko(coin);
  if (!result) throw new HttpError(503, "Live price is unavailable right now. Please try again in a minute.");

  await redisClient.set(cacheKey, JSON.stringify(result), "EX", PRICE_CACHE_SECONDS);
  await rememberLastKnown(coin, result.price);
  return result;
};

export interface OrderBookLevel {
  price: number;
  quantity: number;
}

export interface OrderBookData {
  bids: OrderBookLevel[]; // buy orders, highest price first
  asks: OrderBookLevel[]; // sell orders, lowest price first
}

const toLevels = (rows: unknown): OrderBookLevel[] =>
  Array.isArray(rows)
    ? rows.map(([price, qty]: [string, string]) => ({ price: parseFloat(price), quantity: parseFloat(qty) }))
    : [];

// Binance public order book (no auth needed). Cached for 1 second to stay well within rate limits.
// If no source answers, an empty book is returned so the page keeps working.
export const getOrderBook = async (coin: string, levels = 10): Promise<OrderBookData> => {
  assertSupported(coin);

  const cacheKey = `orderbook:${coin}`;
  const cached = await redisClient.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const result = await fromBinance(`/api/v3/depth?symbol=${coin}&limit=${levels}`, (d) =>
    d?.bids && d?.asks ? { bids: toLevels(d.bids), asks: toLevels(d.asks) } : null
  );
  if (!result) return { bids: [], asks: [] };

  await redisClient.set(cacheKey, JSON.stringify(result), "EX", 1);
  return result;
};
