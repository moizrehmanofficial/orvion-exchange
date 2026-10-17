import { Router } from "express";
import { submitBasicKyc, submitAdvanceKyc, getKycStatus } from "../controllers/kyc.controller";
import { uploadAdvanceKyc } from "../middleware/upload.middleware";
import { protect } from "../middleware/auth.middleware";

const router = Router();

router.use(protect);
router.post("/basic/submit", submitBasicKyc);
router.post("/advance/submit", uploadAdvanceKyc, submitAdvanceKyc);
router.get("/status", getKycStatus);

export default router;