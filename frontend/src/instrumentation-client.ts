import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  // Remove sensitive fields before they reach Sentry:
  // no password, OTP or funding password should ever go to the logs
  beforeSend(event) {
    if (event.request?.data && typeof event.request.data === "object") {
      const data = event.request.data as Record<string, unknown>;
      ["password", "currentPassword", "newPassword", "fundingPassword", "otp", "code", "twoFACode"].forEach((field) => {
        if (data[field]) data[field] = "[REDACTED]";
      });
    }
    return event;
  },
});