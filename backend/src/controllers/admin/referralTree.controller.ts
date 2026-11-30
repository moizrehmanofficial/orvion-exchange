import { Response } from "express";
import mongoose from "mongoose";
import { User } from "../../models/user.model";
import { AuthRequest } from "../../middleware/auth.middleware";

interface FlatUser {
  _id: mongoose.Types.ObjectId;
  fullName: string;
  email: string;
  referralCode: string;
  referredBy?: mongoose.Types.ObjectId;
  basicVerificationStatus: string;
  advanceVerificationStatus: string;
  firstDepositBonusGiven: boolean;
  createdAt: Date;
}

interface TreeNode extends FlatUser {
  children: TreeNode[];
}

const buildTree = (rootUser: FlatUser, flatList: FlatUser[]): TreeNode => {
  const nodeMap = new Map<string, TreeNode>();

  nodeMap.set(rootUser._id.toString(), { ...rootUser, children: [] });
  flatList.forEach((u) => nodeMap.set(u._id.toString(), { ...u, children: [] }));

  flatList.forEach((u) => {
    const node = nodeMap.get(u._id.toString())!;
    const parentId = u.referredBy?.toString();
    if (parentId && nodeMap.has(parentId)) {
      nodeMap.get(parentId)!.children.push(node);
    }
  });

  return nodeMap.get(rootUser._id.toString())!;
};

export const getReferralTree = async (req: AuthRequest, res: Response) => {
  const { search } = req.query;

  if (!search) return res.status(400).json({ message: "search query is required" });

  const rootUser = await User.findOne({
    $or: [{ email: String(search).toLowerCase() }, { referralCode: String(search).toUpperCase() }],
  });

  if (!rootUser) return res.status(404).json({ message: "User not found" });

  const result = await User.aggregate([
    { $match: { _id: rootUser._id } },
    {
      $graphLookup: {
        from: "users",
        startWith: "$_id",
        connectFromField: "_id",
        connectToField: "referredBy",
        as: "downline",
      },
    },
  ]);

  // Sirf woh members dikhao jinhone kam se kam ek deposit complete ki ho — jo nahi
  // karte, wo tree mein bilkul mention nahi hote (unke apne referrals bhi tabhi
  // dikhenge agar wo khud bhi qualifying chain se juday ho)
  const downline: FlatUser[] = (result[0]?.downline || []).filter(
    (u: any) => u.firstDepositBonusGiven === true
  );

  const tree = buildTree(
    {
      _id: rootUser._id,
      fullName: rootUser.fullName,
      email: rootUser.email,
      referralCode: rootUser.referralCode,
      basicVerificationStatus: rootUser.basicVerificationStatus,
      advanceVerificationStatus: rootUser.advanceVerificationStatus,
      firstDepositBonusGiven: rootUser.firstDepositBonusGiven,
      createdAt: rootUser.createdAt,
    },
    downline
  );

  res.json({ tree, totalTeamSize: downline.length });
};