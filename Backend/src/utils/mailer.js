import nodemailer from "nodemailer";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOGO_PATH = path.resolve(__dirname, "../assets/logo_lg.png");

const escapeHtml = (value) =>
    String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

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
    const hasLogo = fs.existsSync(LOGO_PATH);
    const safeName = escapeHtml(name || "there");

    const html = `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #f4f7fb; border-radius: 14px;">
        <div style="background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">
          ${hasLogo ? `
          <div style="background: #0d132b; background-image: linear-gradient(135deg, #0b1026 0%, #1a2352 60%, #24337a 100%); padding: 20px 28px; text-align: center;">
            <img src="cid:nexmeet-logo" alt="NexMeet" height="44" style="display: inline-block; height: 44px; width: auto; border: 0;" />
          </div>` : ""}
          <div style="padding: 28px;">
            <h2 style="margin: 0 0 8px; color: #0f172a; font-size: 20px;">Password Reset Verification</h2>
            <p style="margin: 0 0 18px; color: #475569; font-size: 14px; line-height: 1.5;">
              Hi ${safeName}, use the 6-digit code below to reset your NexMeet password.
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
      </div>
    `;

    await transporter.sendMail({
        from,
        to,
        subject: "NexMeet - Your Password Reset Code",
        text: `Hi ${name || "there"}, your NexMeet password reset code is ${otp}. It expires in 10 minutes.`,
        html,
        ...(hasLogo
            ? {
                  attachments: [
                      {
                          filename: "logo_lg.png",
                          path: LOGO_PATH,
                          cid: "nexmeet-logo"
                      }
                  ]
              }
            : {})
    });
};
