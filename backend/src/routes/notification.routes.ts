import { Router } from "express";
import { protect } from "../middleware/auth.middleware";
import { getMyNotifications, markNotificationRead, getUnreadCount } from "../controllers/notification.controller";

const router = Router();

router.use(protect);

// Specific path hamesha pehle — warna Express isay "/:id" ki tarah match kar sakta hai
router.get("/unread-count", getUnreadCount);
router.get("/", getMyNotifications);
router.post("/:id/read", markNotificationRead);

export default router;