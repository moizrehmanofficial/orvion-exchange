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