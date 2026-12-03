import { parsePagination } from "../../utils/searchHelpers";
import { Response } from "express";
import { User } from "../../models/user.model";
import { SalaryLog } from "../../models/salaryLog.model";
import { runInTransaction } from "../../utils/dbTransaction";
import { logAdminAction } from "../../utils/logAdminAction";
import { notify } from "../../utils/notify";
import { isValidAmount } from "../../utils/validation";
import { roundMoney } from "../../utils/feeCalculations";
import { AuthRequest } from "../../middleware/auth.middleware";

const MAX_BATCH_SIZE = 500;

export const sendSalary = async (req: AuthRequest, res: Response) => {
  const { userIds, amount, note } = req.body;

  if (!Array.isArray(userIds) || userIds.length === 0) {
    return res.status(400).json({ message: "userIds must be a non-empty array" });
  }
  if (userIds.length > MAX_BATCH_SIZE) {
    return res.status(400).json({ message: `Cannot send to more than ${MAX_BATCH_SIZE} users at once` });
  }
  if (!isValidAmount(amount)) {
    return res.status(400).json({ message: "Enter a valid amount" });
  }

  const recipients = await runInTransaction(async (session) => {
    const users = await User.find({ _id: { $in: userIds } }).session(session);

    for (const user of users) {
      user.fundingBalance = roundMoney((user.fundingBalance || 0) + amount);
      await user.save({ session });
    }

    const recipientList = users.map((u) => ({ userId: u._id, fullName: u.fullName, email: u.email }));

    await SalaryLog.create(
      [
        {
          amount,
          recipients: recipientList,
          totalPaid: roundMoney(amount * users.length),
          note: note || "",
          sentBy: req.userId,
        },
      ],
      { session }
    );

    return recipientList;
  });

  Promise.all(
    recipients.map((r) =>
      notify(r.userId, "Salary Credited", `You received $${amount.toFixed(2)}${note ? ` — ${note}` : ""}`, "salary")
    )
  ).catch((err) => console.error("Failed to send salary notifications:", err));

  await logAdminAction(
    req.userId!,
    "send_salary",
    "User",
    undefined,
    `$${amount} to ${recipients.length} users — ${note || "no note"}`
  );

  res.json({ message: `Salary sent to ${recipients.length} users`, recipientCount: recipients.length });
};

export const getSalaryHistory = async (req: AuthRequest, res: Response) => {
  const { page = "1", limit = "20" } = req.query;
  const { pageNum, limitNum } = parsePagination(page, limit);

  const total = await SalaryLog.countDocuments();
  const logs = await SalaryLog.find()
    .populate("sentBy", "fullName")
    .sort({ createdAt: -1 })
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum);

  res.json({ logs, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
};