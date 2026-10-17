import { Router } from "express";
import {
  createSignal,
  getActiveSignals,
  getAllSignalsForAdmin,
  deactivateSignal,
  followSignal,
  getMyOrders,
  getMyEarnings,
} from "../controllers/trade.controller";
import { protect } from "../middleware/auth.middleware";
import { requireAdmin } from "../middleware/adminAuth.middleware";
import { requireMainAdmin } from "../middleware/permissions.middleware";

const router = Router();

router.use(protect);

router.post("/signals", requireAdmin, createSignal);
router.get("/signals", getActiveSignals);
// History aur Deactivate sirf Main Admin ka hai, jaisa UI mein hai. Ab API bhi wahi rule enforce karti hai.
router.get("/signals/all", requireMainAdmin, getAllSignalsForAdmin);
router.post("/signals/:id/deactivate", requireMainAdmin, deactivateSignal);
router.post("/follow", followSignal);
router.get("/orders", getMyOrders);
router.get("/earnings", getMyEarnings);

export default router;