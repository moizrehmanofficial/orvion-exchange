import crypto from "crypto";
import { Response } from "express";
import { WithdrawalAddress } from "../models/withdrawalAddress.model";
import { User } from "../models/user.model";
import { generateOtp, saveOtp, verifyOtp } from "../utils/otp";
import { sendOtpEmail } from "../services/email.service";
import { escapeRegex } from "../utils/searchHelpers";
import { AuthRequest } from "../middleware/auth.middleware";

const MAX_ADDRESSES = 5;
const COOLDOWN_MS = 24 * 60 * 60 * 1000;

type Network = "TRC20" | "ERC20" | "BEP20";

const ADDRESS_PATTERNS: Record<Network, RegExp> = {
  TRC20: /^T[1-9A-HJ-NP-Za-km-z]{33}$/,
  ERC20: /^0x[a-fA-F0-9]{40}$/,
  BEP20: /^0x[a-fA-F0-9]{40}$/,
};

// Type guard: true aane ke baad TypeScript network ko "TRC20" | "ERC20" | "BEP20" maanta hai.
// hasOwnProperty isliye ke "constructor" ya "toString" jaisi strings plain-object lookup mein
// truthy nikalti thin aur aage .test() par 500 error aata.
const isNetwork = (value: unknown): value is Network =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(ADDRESS_PATTERNS, value);

const parseAddressInput = (
  body: any
): { network: Network; address: string; label: string } | { error: string } => {
  const { network, address, label } = body || {};

  if (!isNetwork(network)) return { error: "Invalid network" };
  if (typeof address !== "string") return { error: "Address is required" };
  if (typeof label !== "string" || !label.trim()) return { error: "Label is required" };

  const cleanAddress = address.trim();
  if (!ADDRESS_PATTERNS[network].test(cleanAddress)) {
    return { error: `That is not a valid ${network} address` };
  }

  const cleanLabel = label.trim();
  if (cleanLabel.length > 40) return { error: "Label must be 40 characters or less" };

  return { network, address: cleanAddress, label: cleanLabel };
};

// OTP is exact network+address se bandha hota hai: ek address ke liye mangwaya OTP
// kisi doosre address ko confirm nahi kar sakta.
const otpIdentifier = (userId: string, network: string, address: string) =>
  `${userId}:${crypto.createHash("sha256").update(`${network}|${address}`).digest("hex").slice(0, 24)}`;

const findDuplicate = (userId: string, network: Network, address: string) =>
  WithdrawalAddress.findOne({
    userId,
    status: "active",
    network,
    address: { $regex: `^${escapeRegex(address)}$`, $options: "i" },
  });

export const requestBindOtp = async (req: AuthRequest, res: Response) => {
  const parsed = parseAddressInput(req.body);
  if ("error" in parsed) return res.status(400).json({ message: parsed.error });

  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ message: "User not found" });

  const activeCount = await WithdrawalAddress.countDocuments({ userId: req.userId, status: "active" });
  if (activeCount >= MAX_ADDRESSES) {
    return res.status(400).json({ message: `You can save up to ${MAX_ADDRESSES} addresses. Remove one first.` });
  }

  if (await findDuplicate(req.userId!, parsed.network, parsed.address)) {
    return res.status(400).json({ message: "This address is already saved" });
  }

  const otp = generateOtp();
  await saveOtp("bind_address", otpIdentifier(req.userId!, parsed.network, parsed.address), otp);
  await sendOtpEmail(user.email, otp, "bind_address");

  res.json({ message: "OTP sent to your email" });
};

export const verifyAndBindAddress = async (req: AuthRequest, res: Response) => {
  const parsed = parseAddressInput(req.body);
  if ("error" in parsed) return res.status(400).json({ message: parsed.error });

  const isValid = await verifyOtp(
    "bind_address",
    otpIdentifier(req.userId!, parsed.network, parsed.address),
    req.body.otp
  );
  if (!isValid) return res.status(400).json({ message: "Invalid or expired OTP" });

  const activeCount = await WithdrawalAddress.countDocuments({ userId: req.userId, status: "active" });
  if (activeCount >= MAX_ADDRESSES) {
    return res.status(400).json({ message: `You can save up to ${MAX_ADDRESSES} addresses. Remove one first.` });
  }
  if (await findDuplicate(req.userId!, parsed.network, parsed.address)) {
    return res.status(400).json({ message: "This address is already saved" });
  }

  const now = new Date();

  const bound = await WithdrawalAddress.create({
    userId: req.userId,
    network: parsed.network,
    address: parsed.address,
    label: parsed.label,
    status: "active",
    verifiedAt: now,
    usableAfter: new Date(now.getTime() + COOLDOWN_MS),
  });

  res.json({
    message: "Address bound successfully. It will be usable for withdrawals after 24 hours.",
    address: bound,
  });
};

export const getMyAddresses = async (req: AuthRequest, res: Response) => {
  const addresses = await WithdrawalAddress.find({
    userId: req.userId,
    status: "active",
  }).sort({ createdAt: -1 });

  res.json(addresses);
};

export const removeAddress = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;

  const address = await WithdrawalAddress.findOne({ _id: id, userId: req.userId });
  if (!address) return res.status(404).json({ message: "Address not found" });

  address.status = "removed";
  await address.save();

  res.json({ message: "Address removed" });
};