import { Router } from "express";
import {
  requestRegisterOtp,
  verifyAndRegister,
  login,
  requestPasswordResetOtp,
  resetPassword,
  changePassword,
  refresh,
  logout,
  getMe,
} from "../controllers/auth.controller";
import { verifyLoginTwoFA } from "../controllers/twoFA.controller";
import { protect } from "../middleware/auth.middleware";
import { requireTwoFAPendingToken } from "../middleware/twoFAPending.middleware";
import { authLimiter, otpLimiter, twoFALimiter } from "../middleware/rateLimiter";

const router = Router();

router.post("/register/request-otp", otpLimiter, requestRegisterOtp);
router.post("/register/verify", authLimiter, verifyAndRegister);
router.post("/login", authLimiter, login);
// Token first (so the userId is known), then the 2FA limiter: every user has their own counter
router.post("/login/2fa-verify", requireTwoFAPendingToken, twoFALimiter, verifyLoginTwoFA);
router.post("/forgot-password/request-otp", otpLimiter, requestPasswordResetOtp);
router.post("/forgot-password/reset", authLimiter, resetPassword);
router.post("/change-password", protect, authLimiter, changePassword);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.get("/me", protect, getMe);

export default router;