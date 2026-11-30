import multer from "multer";

const storage = multer.memoryStorage();

const imageFilter = (req: any, file: any, cb: (error: Error | null, acceptFile?: boolean) => void) => {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (allowedTypes.includes(file.mimetype)) cb(null, true);
  else cb(new Error("Only JPEG, PNG, or WEBP images are allowed"));
};

// Basic verification has no file upload: only text fields, so no multer middleware on that route
export const uploadAdvanceKyc = multer({
  storage,
  fileFilter: imageFilter,
  limits: { fileSize: 4 * 1024 * 1024 },
}).fields([
  { name: "cnicFront", maxCount: 1 },
  { name: "cnicBack", maxCount: 1 },
  { name: "selfie", maxCount: 1 },
]);

export const uploadKyc = uploadAdvanceKyc; // backward-compat alias