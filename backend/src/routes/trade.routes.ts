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
// History and Deactivate are Main Admin only, as in the UI. The API now enforces the same rule.
router.get("/signals/all", requireMainAdmin, getAllSignalsForAdmin);
router.post("/signals/:id/deactivate", requireMainAdmin, deactivateSignal);
router.post("/follow", followSignal);
router.get("/orders", getMyOrders);
router.get("/earnings", getMyEarnings);

export default router;