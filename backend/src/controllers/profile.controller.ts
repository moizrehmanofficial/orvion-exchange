import { Response } from "express";
import { User } from "../models/user.model";
import { Transaction } from "../models/transaction.model";
import { runInTransaction } from "../utils/dbTransaction";
import { HttpError } from "../utils/httpError";
import { emitToUser } from "../services/socket.service";
import { AVATARS, getAvatar } from "../constants/avatars";
import { AuthRequest } from "../middleware/auth.middleware";
import { addMoneyStage, PIPELINE } from "../utils/moneyUpdate";

export const getAvatars = async (req: AuthRequest, res: Response) => {
  const user = await User.findById(req.userId).select("avatarKey ownedAvatars").lean();
  if (!user) return res.status(404).json({ message: "User not found" });

  const owned = new Set(user.ownedAvatars || []);

  res.json({
    current: user.avatarKey ?? null,
    avatars: AVATARS.map((a) => ({ ...a, owned: a.tier === "free" || owned.has(a.key) })),
  });
};

// Apply an avatar: either free or already purchased
export const updateAvatar = async (req: AuthRequest, res: Response) => {
  const item = getAvatar(req.body?.avatarKey);
  if (!item) return res.status(400).json({ message: "Invalid avatar" });

  if (item.tier !== "free") {
    const owns = await User.exists({ _id: req.userId, ownedAvatars: item.key });
    if (!owns) return res.status(403).json({ message: "You need to buy this avatar first" });
  }

  await User.updateOne({ _id: req.userId }, { $set: { avatarKey: item.key } });
  res.json({ message: "Avatar updated", avatarKey: item.key });
};

// Buy a premium avatar from the Funding balance, atomically
export const purchaseAvatar = async (req: AuthRequest, res: Response) => {
  const found = getAvatar(req.body?.avatarKey);
  if (!found) return res.status(400).json({ message: "Invalid avatar" });
  if (found.tier === "free") return res.status(400).json({ message: "This avatar is free, no purchase needed" });

  // Round to cents so prices like 9.99 never leave a floating point remainder in the balance
  const item = { ...found, price: Math.round(found.price * 100) / 100 };

  const balances = await runInTransaction(async (session) => {
    // One query checks everything: enough balance, user not banned, avatar not owned yet
    const updated = await User.findOneAndUpdate(
      {
        _id: req.userId,
        isBanned: false,
        fundingBalance: { $gte: item.price },
        ownedAvatars: { $ne: item.key },
      },
      [
        addMoneyStage("fundingBalance", -item.price),
        {
          $set: {
            ownedAvatars: { $setUnion: [{ $ifNull: ["$ownedAvatars", []] }, [item.key]] },
            avatarKey: item.key,
          },
        },
      ],
      { returnDocument: "after", session, ...PIPELINE }
    ).select("fundingBalance tradingBalance pendingVolumeRemaining");

    if (!updated) {
      const current = await User.findById(req.userId).session(session).select("fundingBalance ownedAvatars isBanned");
      if (!current) throw new HttpError(404, "User not found");
      if (current.isBanned) throw new HttpError(403, "Your account is suspended");
      if ((current.ownedAvatars || []).includes(item.key)) throw new HttpError(400, "You already own this avatar");
      throw new HttpError(400, "Insufficient funding balance");
    }

    await Transaction.create(
      [
        {
          userId: updated._id,
          type: "avatar_purchase",
          amount: item.price,
          fee: 0,
          netAmount: item.price,
          status: "completed",
          fromWallet: "funding",
          note: `Avatar purchase - ${item.key}`,
        },
      ],
      { session }
    );

    return {
      fundingBalance: updated.fundingBalance,
      tradingBalance: updated.tradingBalance,
      pendingVolumeRemaining: updated.pendingVolumeRemaining,
    };
  });

  emitToUser(req.userId!, "wallet:update", balances);
  res.json({ message: "Avatar purchased", avatarKey: item.key, ...balances });
};