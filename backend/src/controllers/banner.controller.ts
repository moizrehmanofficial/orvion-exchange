import { Response } from "express";
import { Banner } from "../models/banner.model";
import { getSignedR2Url } from "../services/r2.service";
import { redisClient } from "../config/redis";
import { AuthRequest } from "../middleware/auth.middleware";

const CACHE_KEY = "banners:active";
const CACHE_SECONDS = 600; // 10 minutes; the signed URL must stay valid longer than this

export const getActiveBanners = async (req: AuthRequest, res: Response) => {
  const cached = await redisClient.get(CACHE_KEY);
  if (cached) {
    res.set("Cache-Control", "private, max-age=300");
    return res.json(JSON.parse(cached));
  }

  const banners = await Banner.find({ isActive: true }).sort({ order: 1, createdAt: -1 });
  const withSignedUrls = await Promise.all(
    banners.map(async (b) => ({
      _id: b._id,
      title: b.title,
      link: b.link,
      type: b.type,
      imageUrl: await getSignedR2Url(b.imageUrl, 3600),
    }))
  );

  await redisClient.set(CACHE_KEY, JSON.stringify(withSignedUrls), "EX", CACHE_SECONDS);
  res.set("Cache-Control", "private, max-age=300");
  res.json(withSignedUrls);
};