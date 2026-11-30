import crypto from "crypto";
import { Response } from "express";
import { Banner } from "../../models/banner.model";
import { uploadToR2, getSignedR2Url } from "../../services/r2.service";
import { logAdminAction } from "../../utils/logAdminAction";
import { AuthRequest } from "../../middleware/auth.middleware";
import { redisClient } from "../../config/redis";

const clearBannerCache = () => redisClient.del("banners:active");

const isHttpsUrl = (value: string) => {
  if (value.length > 500) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

export const getAllBannersAdmin = async (req: AuthRequest, res: Response) => {
  const banners = await Banner.find().sort({ order: 1, createdAt: -1 });
  const withSignedUrls = await Promise.all(
    banners.map(async (b) => ({
      _id: b._id,
      title: b.title,
      link: b.link,
      type: b.type,
      isActive: b.isActive,
      order: b.order,
      createdAt: b.createdAt,
      imageUrl: await getSignedR2Url(b.imageUrl),
    }))
  );
  res.json(withSignedUrls);
};

export const uploadBanner = async (req: AuthRequest, res: Response) => {
  const file = (req as any).file;
  const { type } = req.body;
  const bannerType = type === "fixed" ? "fixed" : "auto";
  const title = typeof req.body.title === "string" ? req.body.title.trim().slice(0, 100) : "";
  const link = typeof req.body.link === "string" ? req.body.link.trim() : "";

  if (!file) return res.status(400).json({ message: "Image file is required" });

  // Only https links or paths inside the app. javascript:, data: and http: links are refused.
  if (link && !(isHttpsUrl(link) || /^\/(?!\/)[\w\-/?=&.%#]*$/.test(link))) {
    return res.status(400).json({ message: "Link must start with https:// or be an app path such as /assets" });
  }

  // Only ONE fixed banner may be active at a time, so check first
  if (bannerType === "fixed") {
    const existingFixed = await Banner.findOne({ type: "fixed" });
    if (existingFixed) {
      return res.status(400).json({
        message: "A fixed banner already exists. Please remove it first before adding a new one.",
      });
    }
  }

  // The original file name is not used in the storage key (it can contain any characters)
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.mimetype as string] || "img";
  const key = await uploadToR2(file.buffer, `banners/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`, file.mimetype);
  const lastBanner = await Banner.findOne({ type: bannerType }).sort({ order: -1 });
  const nextOrder = (lastBanner?.order || 0) + 1;

  const banner = await Banner.create({
    imageUrl: key,
    title: title || undefined,
    link: link || undefined,
    type: bannerType,
    isActive: true,
    order: nextOrder,
  });

  await logAdminAction(req.userId!, "upload_banner", "Banner", banner._id.toString(), `${bannerType}: ${title || ""}`);
  await clearBannerCache();
  res.json({ message: "Banner uploaded", banner });
};

export const toggleBannerActive = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const banner = await Banner.findById(id);
  if (!banner) return res.status(404).json({ message: "Banner not found" });
  banner.isActive = !banner.isActive;
  await banner.save();
  await logAdminAction(req.userId!, banner.isActive ? "enable_banner" : "disable_banner", "Banner", id);
  await clearBannerCache();
  res.json({ message: banner.isActive ? "Banner enabled" : "Banner disabled" });
};

export const deleteBanner = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const banner = await Banner.findById(id);
  if (!banner) return res.status(404).json({ message: "Banner not found" });
  await Banner.findByIdAndDelete(id);
  await logAdminAction(req.userId!, "delete_banner", "Banner", id, banner.title);
  await clearBannerCache();
  res.json({ message: "Banner deleted" });
};