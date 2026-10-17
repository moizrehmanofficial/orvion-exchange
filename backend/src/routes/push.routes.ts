import { Router } from "express";
import { protect } from "../middleware/auth.middleware";
import {
  getVapidPublicKey,
  subscribeToPush,
  unsubscribeFromPush,
  getPushStatus,
} from "../controllers/push.controller";

const router = Router();

router.use(protect);
router.get("/vapid-public-key", getVapidPublicKey);
router.get("/status", getPushStatus);
router.post("/subscribe", subscribeToPush);
router.post("/unsubscribe", unsubscribeFromPush);

export default router;