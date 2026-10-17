import { Router } from "express";
import { getAvatars, updateAvatar, purchaseAvatar } from "../controllers/profile.controller";
import { protect } from "../middleware/auth.middleware";

const router = Router();

router.use(protect);
router.get("/avatars", getAvatars);
router.patch("/avatar", updateAvatar);
router.post("/avatars/purchase", purchaseAvatar);

export default router;