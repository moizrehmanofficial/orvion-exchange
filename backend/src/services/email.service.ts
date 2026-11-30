import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.BREVO_SMTP_HOST,
  port: Number(process.env.BREVO_SMTP_PORT),
  auth: {
    user: process.env.BREVO_SMTP_USER,
    pass: process.env.BREVO_SMTP_PASS,
  },
});

export const sendOtpEmail = async (to: string, otp: string, purpose: string) => {
  const purposeText: Record<string, string> = {
    register: "complete your registration",
    bind_address: "confirm your withdrawal address",
    funding_password: "set your funding password",
    password_reset: "reset your password",
  };

  try {
    await transporter.sendMail({
      from: `"Orvion Exchange" <${process.env.EMAIL_FROM}>`,
      to,
      subject: `Your OTP Code: ${otp}`,
      html: `
        <div style="font-family: sans-serif; max-width: 400px; margin: 0 auto;">
          <h2>Your verification code</h2>
          <p>Use this code to ${purposeText[purpose] || "verify your request"}:</p>
          <p style="font-size: 28px; font-weight: bold; letter-spacing: 4px;">${otp}</p>
          <p style="color: #888; font-size: 13px;">This code expires in 10 minutes. If you didn't request this, ignore this email.</p>
        </div>
      `,
    });
  } catch (err) {
    if (process.env.NODE_ENV === "production") {
      // The OTP never goes to the logs
      console.error("Failed to send email to", to, (err as Error).message);
      throw new Error("Could not send the email");
    }
    console.error("Failed to send email:", err);
    console.log(`[DEV FALLBACK] OTP for ${to}: ${otp}`);
  }
};
// Sent when someone tries to register with an email that already has an account.
// The page shows the same "OTP sent" message either way, so it does not reveal who is registered.
export const sendAccountExistsEmail = async (to: string) => {
  try {
    await transporter.sendMail({
      from: `"Orvion Exchange" <${process.env.EMAIL_FROM}>`,
      to,
      subject: "You already have an Orvion Exchange account",
      html: `
        <div style="font-family: sans-serif; max-width: 400px; margin: 0 auto;">
          <h2>You already have an account</h2>
          <p>Someone tried to register a new account with this email. This email is already registered.</p>
          <p>If it was you, log in instead. If you forgot your password, use "Forgot password" on the login page.</p>
          <p style="color: #888; font-size: 13px;">If this was not you, you can ignore this email.</p>
        </div>
      `,
    });
  } catch (err) {
    console.error("Failed to send account-exists email:", (err as Error).message);
    if (process.env.NODE_ENV !== "production") console.log(`[DEV FALLBACK] Account-exists email for ${to}`);
  }
};
