import nodemailer from "nodemailer";

const createTransporter = () => {
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!user || !pass) {
        throw new Error("Email service is not configured. Set SMTP_USER and SMTP_PASS in Backend/.env.");
    }

    return nodemailer.createTransport({
        host: process.env.SMTP_HOST || "smtp.gmail.com",
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
            user,
            pass
        }
    });
};

export const sendResetOtpEmail = async ({ to, name, otp }) => {
    const transporter = createTransporter();
    const from = process.env.SMTP_FROM || `"NexMeet" <${process.env.SMTP_USER}>`;

    const html = `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #f4f7fb; border-radius: 14px;">
        <div style="background: #ffffff; border-radius: 12px; padding: 28px; border: 1px solid #e2e8f0;">
          <h2 style="margin: 0 0 8px; color: #0f172a; font-size: 20px;">Password Reset Verification</h2>
          <p style="margin: 0 0 18px; color: #475569; font-size: 14px; line-height: 1.5;">
            Hi ${name || "there"}, use the 6-digit code below to reset your NexMeet password.
          </p>
          <div style="background: #eef2ff; border: 1px solid #c7d2fe; border-radius: 10px; padding: 16px; text-align: center; margin-bottom: 18px;">
            <span style="font-size: 28px; font-weight: 700; letter-spacing: 8px; color: #3b5bdb; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;">
              ${otp}
            </span>
          </div>
          <p style="margin: 0; color: #64748b; font-size: 13px; line-height: 1.5;">
            This code expires in <strong>10 minutes</strong>. If you didn&apos;t request a password reset, you can safely ignore this email.
          </p>
        </div>
      </div>
    `;

    await transporter.sendMail({
        from,
        to,
        subject: "NexMeet - Your Password Reset Code",
        text: `Hi ${name || "there"}, your NexMeet password reset code is ${otp}. It expires in 10 minutes.`,
        html
    });
};
