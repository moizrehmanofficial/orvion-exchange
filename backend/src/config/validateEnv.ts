const REQUIRED = [
  "MONGO_URI", "REDIS_URL",
  "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "JWT_2FA_SECRET", "TWOFA_ENCRYPTION_KEY",
  "NOWPAYMENTS_API_KEY", "NOWPAYMENTS_IPN_SECRET", "NOWPAYMENTS_IPN_CALLBACK_URL",
  "R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME", "R2_ENDPOINT",
  "BREVO_SMTP_HOST", "BREVO_SMTP_PORT", "BREVO_SMTP_USER", "BREVO_SMTP_PASS", "EMAIL_FROM",
  "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT",
  "FRONTEND_URL",
];

const JWT_SECRETS = ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "JWT_2FA_SECRET"];

// In production the server refuses to start with placeholder or weak secrets
export const assertProductionConfig = () => {
  if (process.env.NODE_ENV !== "production") return;

  const problems: string[] = [];

  for (const key of REQUIRED) {
    if (!process.env[key]) problems.push(`${key} is missing`);
  }

  for (const key of JWT_SECRETS) {
    const value = process.env[key] || "";
    if (value && (value.length < 48 || /change|abc123|xyz789|secret|password/i.test(value))) {
      problems.push(`${key} looks weak or like a placeholder (use 64+ random characters)`);
    }
  }

  const values = JWT_SECRETS.map((k) => process.env[k]);
  if (new Set(values).size !== values.length) problems.push("The three JWT secrets must all be different");

  if (/localhost|ngrok/i.test(process.env.NOWPAYMENTS_IPN_CALLBACK_URL || "")) {
    problems.push("NOWPAYMENTS_IPN_CALLBACK_URL still points to localhost/ngrok");
  }
  if (/localhost/i.test(process.env.FRONTEND_URL || "")) {
    problems.push("FRONTEND_URL still points to localhost");
  }

  if (problems.length > 0) {
    console.error("Refusing to start, production config problems:");
    problems.forEach((p) => console.error(` - ${p}`));
    process.exit(1);
  }
};