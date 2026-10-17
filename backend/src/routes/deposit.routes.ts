import { Router } from "express";
import {
  initiateDeposit,
  getActiveDeposit,
  cancelDeposit,
  getMyDeposits,
  getDepositStatus,
} from "../controllers/deposit.controller";
import { protect } from "../middleware/auth.middleware";

const router = Router();

router.use(protect);
router.post("/", initiateDeposit);
router.get("/active", getActiveDeposit);
router.post("/:id/cancel", cancelDeposit);
router.get("/", getMyDeposits);
router.get("/:id/status", getDepositStatus);

export default router;