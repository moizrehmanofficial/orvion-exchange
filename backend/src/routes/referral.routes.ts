import { Router } from "express";
import { getMyReferralInfo } from "../controllers/referral.controller";
import { protect } from "../middleware/auth.middleware";

const router = Router();

router.use(protect);
router.get("/me", getMyReferralInfo);

export default router;