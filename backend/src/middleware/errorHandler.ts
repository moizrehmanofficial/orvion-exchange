import { Request, Response, NextFunction } from "express";
import { captureError } from "../config/sentry";
import { HttpError } from "../utils/httpError";

const SENSITIVE_KEYS = new Set([
  "password", "newpassword", "currentpassword", "fundingpassword",
  "otp", "code", "token", "pendingtoken", "refreshtoken", "secret", "twofasecret",
]);

const redact = (value: any, depth = 0): any => {
  if (value === null || typeof value !== "object") return value;
  // Bohot gehre nested object ko poora hata do. Pehle ye bina redact kiye Sentry ko jata tha.
  if (depth > 3) return "[Truncated]";
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = SENSITIVE_KEYS.has(k.toLowerCase()) ? "[REDACTED]" : redact(v, depth + 1);
  }
  return out;
};

const GENERIC_MESSAGES: Record<number, string> = {
  400: "Invalid request",
  401: "Login required",
  403: "You do not have permission to do this",
  404: "Not found",
  409: "This request conflicts with the current state",
  413: "Request is too large",
  429: "Too many requests, please slow down",
};

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  // Response shuru ho chuka ho to dobara bhejne se crash hota hai, Express ko default handler karne do
  if (res.headersSent) return next(err);

  let status: number = err.statusCode || err.status || 500;
  let message: string;

  if (err instanceof HttpError) {
    message = err.message; // hamara apna likha hua message, user ko dikhana theek hai
  } else if (err.name === "MulterError") {
    status = 400;
    message = err.code === "LIMIT_FILE_SIZE" ? "File is too large" : "Invalid file upload";
  } else if (err.type === "entity.too.large") {
    status = 413;
    message = GENERIC_MESSAGES[413];
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid request body";
  } else if (err.name === "CastError" || err.name === "ValidationError") {
    status = 400;
    message = GENERIC_MESSAGES[400];
  } else if (err.code === 11000) {
    status = 409;
    message = "This value is already in use";
  } else {
    // Library ke 4xx errors ka message seedha nahi dikhate, andar ki tafseel leak ho sakti hai
    message = GENERIC_MESSAGES[status] || GENERIC_MESSAGES[400];
  }

  if (status >= 500) {
    console.error("Unhandled error:", err);
    captureError(err, {
      path: req.path,
      method: req.method,
      userId: (req as any).userId,
      body: redact(req.body),
    });
    message = "Something went wrong, please try again";
  }

  res.status(status).json({ message });
};