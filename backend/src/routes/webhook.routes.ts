import { Router } from "express";
import { nowPaymentsWebhook } from "../controllers/deposit.controller";

const router = Router();

router.post("/nowpayments", nowPaymentsWebhook);

export default router;