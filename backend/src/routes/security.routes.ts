import { Router } from "express";
import {
  requestBindOtp,
  verifyAndBindAddress,
  getMyAddresses,
  removeAddress,
} from "../controllers/withdrawalAddress.controller";
import {
  requestFundingPasswordOtp,
  setFundingPassword,
} from "../controllers/fundingPassword.controller";
import { setupTwoFA, enableTwoFA, disableTwoFA } from "../controllers/twoFA.controller";
import { protect } from "../middleware/auth.middleware";
import { authLimiter, otpLimiter, twoFALimiter } from "../middleware/rateLimiter";

const router = Router();

router.use(protect);

router.post("/withdrawal-address/request-otp", otpLimiter, requestBindOtp);
router.post("/withdrawal-address/verify", verifyAndBindAddress);
router.get("/withdrawal-address", getMyAddresses);
router.delete("/withdrawal-address/:id", removeAddress);

router.post("/funding-password/request-otp", otpLimiter, requestFundingPasswordOtp);
router.post("/funding-password/set", setFundingPassword);

router.post("/2fa/setup", authLimiter, setupTwoFA); // asks for the login password, so brute force is limited
router.post("/2fa/enable", twoFALimiter, enableTwoFA);
router.post("/2fa/disable", twoFALimiter, disableTwoFA);

export default router;