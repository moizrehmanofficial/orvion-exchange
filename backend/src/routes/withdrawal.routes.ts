import { Router } from "express";
import { submitWithdrawal, getMyWithdrawals } from "../controllers/withdrawal.controller";
import { protect } from "../middleware/auth.middleware";
import { authLimiter } from "../middleware/rateLimiter";

const router = Router();

router.use(protect);

router.post("/", authLimiter, submitWithdrawal); // protects against funding-password brute force
router.get("/", getMyWithdrawals);

export default router;