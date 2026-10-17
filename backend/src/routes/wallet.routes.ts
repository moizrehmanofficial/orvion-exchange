import { Router } from "express";
import { transfer, getWallet } from "../controllers/wallet.controller";
import { protect } from "../middleware/auth.middleware";

const router = Router();

router.use(protect);

router.get("/", getWallet);
router.post("/transfer", transfer);

export default router;