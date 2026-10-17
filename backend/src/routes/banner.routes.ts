import { Router } from "express";
import { getActiveBanners } from "../controllers/banner.controller";
import { protect } from "../middleware/auth.middleware";

const router = Router();
router.use(protect);
router.get("/", getActiveBanners);

export default router;