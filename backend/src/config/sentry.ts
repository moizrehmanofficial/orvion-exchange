import * as Sentry from "@sentry/node";

export const initSentry = () => {
  if (!process.env.SENTRY_DSN) {
    console.warn("SENTRY_DSN not set — error monitoring is disabled");
    return;
  }

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || "development",
    // Performance monitoring — production mein sirf 10% requests trace karte hain
    // (cost aur noise kam rakhne ke liye), development mein sab
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  });

  console.log("Sentry error monitoring initialized");
};

// Manually koi error report karne ke liye — jahan hum khud catch kar rahe hon
// lekin phir bhi Sentry ko batana chahte hon (jaise failed webhooks)
export const captureError = (error: unknown, context?: Record<string, any>) => {
  if (!process.env.SENTRY_DSN) return;
  Sentry.captureException(error, context ? { extra: context } : undefined);
};