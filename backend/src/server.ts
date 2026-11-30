import "./config/env";
import express from "express";
import { createServer } from "http";
import cors from "cors";
import cookieParser from "cookie-parser";
import { connectDB } from "./config/db";
import "./config/redis";
import "./jobs/queue";
import "./jobs/maintenance";
import helmet from "helmet";
import { initSentry, captureError } from "./config/sentry";
import { errorHandler } from "./middleware/errorHandler";
import { initSocket } from "./services/socket.service";
import { globalLimiter } from "./middleware/rateLimiter";
import authRoutes from "./routes/auth.routes";
import walletRoutes from "./routes/wallet.routes";
import tradeRoutes from "./routes/trade.routes";
import securityRoutes from "./routes/security.routes";
import withdrawalRoutes from "./routes/withdrawal.routes";
import kycRoutes from "./routes/kyc.routes";
import depositRoutes from "./routes/deposit.routes";
import adminRoutes from "./routes/admin.routes";
import marketRoutes from "./routes/market.routes";
import referralRoutes from "./routes/referral.routes";
import notificationRoutes from "./routes/notification.routes";
import webhookRoutes from "./routes/webhook.routes";
import bannerRoutes from "./routes/banner.routes";
import pushRoutes from "./routes/push.routes";
import profileRoutes from "./routes/profile.routes";
import { assertProductionConfig } from "./config/validateEnv";

assertProductionConfig();
initSentry();

const app = express();

// Behind a proxy, the real client IP comes from X-Forwarded-For
app.set("trust proxy", Number(process.env.TRUST_PROXY ?? 1));
app.disable("x-powered-by");
// The frontend (app.) and the API (api.) run on different subdomains, so the cross-origin resource policy is relaxed
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:3000").split(",").map((s) => s.trim());
app.use(cors({ origin: allowedOrigins, credentials: true }));

app.use(
  express.json({
    verify: (req: any, res, buf) => {
      req.rawBody = buf.toString("utf8");
    },
  })
);

app.use(cookieParser());

app.use("/api/deposit/webhook", webhookRoutes);
app.use(globalLimiter);
app.use("/api/banners", bannerRoutes);
app.use("/api/push", pushRoutes);
app.use("/api/profile", profileRoutes);

app.get("/", (req, res) => {
  res.json({ message: "Backend is alive!" });
});

app.use("/api/auth", authRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api/trade", tradeRoutes);
app.use("/api/security", securityRoutes);
app.use("/api/withdrawal", withdrawalRoutes);
app.use("/api/kyc", kycRoutes);
app.use("/api/deposit", depositRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/market", marketRoutes);
app.use("/api/referral", referralRoutes);
app.use("/api/notification", notificationRoutes);

// Unknown API paths answer with JSON, like every other API error
app.use("/api", (req, res) => {
  res.status(404).json({ message: "Not found" });
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const httpServer = createServer(app);
initSocket(httpServer);

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
  captureError(err);
  // The process state can no longer be trusted: let it crash, the hosting platform restarts it
  setTimeout(() => process.exit(1), 1000);
});

const startServer = async () => {
  await connectDB();
  httpServer.listen(PORT, () => {
    console.log(`Server is running: http://localhost:${PORT}`);
    console.log(`Socket.io is ready for real-time connections`);
  });
};

startServer();