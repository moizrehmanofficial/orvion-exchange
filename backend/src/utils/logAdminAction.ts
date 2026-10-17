import { AdminLog } from "../models/adminLog.model";

export const logAdminAction = async (
  adminId: string,
  action: string,
  targetModel?: string,
  targetId?: string,
  details?: string
) => {
  await AdminLog.create({ adminId, action, targetModel, targetId, details });
};