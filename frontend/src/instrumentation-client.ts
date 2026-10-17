import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  // Sensitive fields ko Sentry tak pahunchne se pehle hata dete hain —
  // koi bhi password, OTP, ya funding password kabhi logs mein nahi jana chahiye
  beforeSend(event) {
    if (event.request?.data) {
      const data = event.request.data as any;
      ["password", "fundingPassword", "newPassword", "otp"].forEach((field) => {
        if (data[field]) data[field] = "[REDACTED]";
      });
    }
    return event;
  },
});