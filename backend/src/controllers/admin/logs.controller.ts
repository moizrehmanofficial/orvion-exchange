import { parsePagination } from "../../utils/searchHelpers";
import { Response } from "express";
import { AdminLog } from "../../models/adminLog.model";
import { AuthRequest } from "../../middleware/auth.middleware";

export const getAdminLogs = async (req: AuthRequest, res: Response) => {
  const { page = "1", limit = "20" } = req.query;
  const { pageNum, limitNum } = parsePagination(page, limit);

  const total = await AdminLog.countDocuments();
  const logs = await AdminLog.find()
    .populate("adminId", "fullName email")
    .sort({ createdAt: -1 })
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum);

  res.json({ logs, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
};