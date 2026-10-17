import { Request, Response } from "express";
import { getPriceWithChange, getOrderBook, SUPPORTED_COINS } from "../services/price.service";

export const getMarketPrices = async (req: Request, res: Response) => {
  const prices = await Promise.all(
    SUPPORTED_COINS.map(async (coin) => {
      try {
        const { price, change24h } = await getPriceWithChange(coin);
        return { coin, price, change24h };
      } catch {
        return { coin, price: null, change24h: null };
      }
    })
  );

  res.json(prices);
};

export const getOrderBookForSymbol = async (req: Request, res: Response) => {
  const symbol = (req.params.symbol as string).toUpperCase();

  if (!SUPPORTED_COINS.includes(symbol)) {
    return res.status(400).json({ message: "Unsupported symbol" });
  }

  try {
    const orderBook = await getOrderBook(symbol);
    res.json(orderBook);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch order book" });
  }
};