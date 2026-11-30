import { Router } from "express";
import { protect } from "../middleware/auth.middleware";
import { getMyNotifications, markNotificationRead, getUnreadCount } from "../controllers/notification.controller";

const router = Router();

router.use(protect);

// Specific paths always come first, otherwise Express may match them as "/:id"
router.get("/unread-count", getUnreadCount);
router.get("/", getMyNotifications);
router.post("/:id/read", markNotificationRead);

export default router;