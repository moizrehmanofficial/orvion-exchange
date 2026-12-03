import { Router } from "express";
import { protect } from "../middleware/auth.middleware";
import { requireAdmin } from "../middleware/adminAuth.middleware";
import { requireMainAdmin } from "../middleware/permissions.middleware";
import {
  getDepositHistory,
  getUnderpaidDeposits,
  approveUnderpaidDeposit,
  rejectUnderpaidDeposit,
} from "../controllers/admin/deposits.controller";
import {
  getPendingWithdrawals,
  getWithdrawalHistory,
  approveWithdrawal,
  rejectWithdrawal,
} from "../controllers/admin/withdrawals.controller";
import {
  getPendingBasicKyc,
  approveBasicKyc,
  rejectBasicKyc,
  getPendingAdvanceKyc,
  approveAdvanceKyc,
  rejectAdvanceKyc,
  getKycHistory,
} from "../controllers/admin/kyc.controller";
import { getPendingKycCount } from "../controllers/admin/kycStats.controller";
import {
  getUsers,
  getUserDetail,
  toggleBan,
  adjustBalance,
  updateUser,
  resetFundingPassword,
  deleteUser,
} from "../controllers/admin/users.controller";
import { getReferralTree } from "../controllers/admin/referralTree.controller";
import { sendSalary, getSalaryHistory } from "../controllers/admin/salary.controller";
import { sendBroadcast, getBroadcastHistory } from "../controllers/admin/broadcast.controller";
import { getAdminLogs } from "../controllers/admin/logs.controller";
import { createAdmin, getAdmins, revokeAdmin } from "../controllers/admin/createAdmin.controller";
import { getRevenue, resetRevenue } from "../controllers/admin/revenue.controller";
import { getLevelCounts, getLevelAchievements } from "../controllers/admin/levels.controller";
import { getAvatarSales, resetAvatarRevenue } from "../controllers/admin/avatarSales.controller";
import { getDashboardStats, getCashflow, bumpDashboard } from "../controllers/admin/dashboard.controller";

import { getAllBannersAdmin, uploadBanner, toggleBannerActive, deleteBanner } from "../controllers/admin/banner.controller";
import multer from "multer";
import { HttpError } from "../utils/httpError";

const uploadBannerImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req: any, file: any, cb: any) => {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) cb(null, true);
    else cb(new HttpError(400, "Only JPEG, PNG, or WEBP images are allowed"));
  },
});

const router = Router();

router.use(protect, requireAdmin);

// Any successful admin action (approve, reject, edit, delete) invalidates the dashboard cache
router.use((req, res, next) => {
  if (req.method !== "GET") {
    res.on("finish", () => {
      if (res.statusCode < 400) bumpDashboard();
    });
  }
  next();
});

// Sub Admin + Main Admin
router.get("/users", getUsers);
router.get("/withdrawals/pending", getPendingWithdrawals);
router.post("/withdrawals/:id/approve", approveWithdrawal);
router.post("/withdrawals/:id/reject", rejectWithdrawal);
router.get("/kyc/pending-count", getPendingKycCount);
router.get("/kyc/basic/pending", getPendingBasicKyc);
router.post("/kyc/basic/:id/approve", approveBasicKyc);
router.post("/kyc/basic/:id/reject", rejectBasicKyc);
router.get("/kyc/advance/pending", getPendingAdvanceKyc);
router.post("/kyc/advance/:id/approve", approveAdvanceKyc);
router.post("/kyc/advance/:id/reject", rejectAdvanceKyc);
router.get("/revenue", getRevenue);
router.get("/levels", getLevelCounts);
router.get("/avatar-sales", getAvatarSales);
router.get("/dashboard/stats", getDashboardStats);
router.get("/dashboard/cashflow", getCashflow);
router.post("/avatar-sales/reset", requireMainAdmin, resetAvatarRevenue);
router.get("/levels/:level", getLevelAchievements);
router.post("/revenue/reset", requireMainAdmin, resetRevenue);



// Main Admin only
router.get("/users/:id", requireMainAdmin, getUserDetail);
router.patch("/users/:id", requireMainAdmin, updateUser);
router.post("/users/:id/toggle-ban", requireMainAdmin, toggleBan);
router.post("/users/:id/adjust-balance", requireMainAdmin, adjustBalance);
router.post("/users/:id/reset-funding-password", requireMainAdmin, resetFundingPassword);
router.delete("/users/:id", requireMainAdmin, deleteUser);

router.get("/deposits", requireMainAdmin, getDepositHistory);
router.get("/deposits/underpaid", requireMainAdmin, getUnderpaidDeposits);
router.post("/deposits/:id/approve", requireMainAdmin, approveUnderpaidDeposit);
router.post("/deposits/:id/reject", requireMainAdmin, rejectUnderpaidDeposit);

router.get("/withdrawals/history", requireMainAdmin, getWithdrawalHistory);
router.get("/kyc/history", requireMainAdmin, getKycHistory);
router.get("/broadcast/history", requireMainAdmin, getBroadcastHistory);
router.get("/salary/history", requireMainAdmin, getSalaryHistory);

router.get("/referral-tree", requireMainAdmin, getReferralTree);
router.post("/salary", requireMainAdmin, sendSalary);
router.post("/broadcast", requireMainAdmin, sendBroadcast);
router.get("/logs", requireMainAdmin, getAdminLogs);
router.get("/admins", requireMainAdmin, getAdmins);
router.post("/admins", requireMainAdmin, createAdmin);
router.post("/admins/:id/revoke", requireMainAdmin, revokeAdmin);

router.get("/banners", requireMainAdmin, getAllBannersAdmin);
router.post("/banners", requireMainAdmin, uploadBannerImage.single("image"), uploadBanner);
router.post("/banners/:id/toggle", requireMainAdmin, toggleBannerActive);
router.delete("/banners/:id", requireMainAdmin, deleteBanner);

export default router;