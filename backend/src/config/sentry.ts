import * as Sentry from "@sentry/node";

export const initSentry = () => {
  if (!process.env.SENTRY_DSN) {
    console.warn("SENTRY_DSN not set — error monitoring is disabled");
    return;
  }

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || "development",
    // Performance monitoring: production traces only 10% of requests
    // (to keep cost and noise low), development traces all of them
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  });

  console.log("Sentry error monitoring initialized");
};

// Reports an error manually, for places where we catch it ourselves
// but still want Sentry to know (for example failed webhooks)
export const captureError = (error: unknown, context?: Record<string, any>) => {
  if (!process.env.SENTRY_DSN) return;
  Sentry.captureException(error, context ? { extra: context } : undefined);
};