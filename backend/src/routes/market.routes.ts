import { Router } from "express";
import { getMarketPrices, getOrderBookForSymbol } from "../controllers/market.controller";
import { protect } from "../middleware/auth.middleware";

const router = Router();

router.use(protect);
router.get("/prices", getMarketPrices);
router.get("/orderbook/:symbol", getOrderBookForSymbol);

export default router;