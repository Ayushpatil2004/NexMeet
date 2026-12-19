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

const buildResetEmailHtml = ({ name, otp, logoSrc }) => {
    const safeName = escapeHtml(name || "there");
    return `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #f4f7fb; border-radius: 14px;">
        <div style="background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">
          ${logoSrc ? `
          <div style="background: #0d132b; background-image: linear-gradient(135deg, #0b1026 0%, #1a2352 60%, #24337a 100%); padding: 20px 28px; text-align: center;">
            <img src="${logoSrc}" alt="NexMeet" height="44" style="display: inline-block; height: 44px; width: auto; border: 0;" />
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
};

const sendViaBrevoApi = async ({ to, name, otp }) => {
    const apiKey = process.env.BREVO_API_KEY?.trim();
    const senderEmail = (process.env.BREVO_SENDER_EMAIL || process.env.SMTP_USER || "").trim();

    if (!senderEmail) {
        throw new Error("Set BREVO_SENDER_EMAIL (or SMTP_USER) in environment variables.");
    }

    const frontendBase = (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || "")
        .split(",")[0]
        .trim()
        .replace(/\/+$/, "");
    const logoSrc = frontendBase && frontendBase !== "*" ? `${frontendBase}/logo_lg.png` : "";

    const htmlContent = buildResetEmailHtml({ name, otp, logoSrc });
    const textContent = `Hi ${name || "there"}, your NexMeet password reset code is ${otp}. It expires in 10 minutes.`;

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            accept: "application/json",
            "content-type": "application/json",
            "api-key": apiKey
        },
        body: JSON.stringify({
            sender: { name: "NexMeet", email: senderEmail },
            to: [{ email: to, name: name || to }],
            subject: "NexMeet - Your Password Reset Code",
            htmlContent,
            textContent
        })
    });

    if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody?.message || `Email API failed with status ${response.status}`);
    }
};

const createTransporter = () => {
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!user || !pass) {
        throw new Error("Email service is not configured. Set BREVO_API_KEY or SMTP credentials.");
    }

    return nodemailer.createTransport({
        host: process.env.SMTP_HOST || "smtp.gmail.com",
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000,
        auth: {
            user,
            pass
        }
    });
};

export const sendResetOtpEmail = async ({ to, name, otp }) => {
    if (process.env.BREVO_API_KEY?.trim()) {
        await sendViaBrevoApi({ to, name, otp });
        return;
    }

    const transporter = createTransporter();
    const from = process.env.SMTP_FROM || `"NexMeet" <${process.env.SMTP_USER}>`;
    const hasLogo = fs.existsSync(LOGO_PATH);
    const html = buildResetEmailHtml({
        name,
        otp,
        logoSrc: hasLogo ? "cid:nexmeet-logo" : ""
    });

    try {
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
    } catch (err) {
        if (err?.code === "ETIMEDOUT" || err?.code === "ESOCKET" || err?.code === "ECONNREFUSED") {
            throw new Error(
                "SMTP connection timed out. On Render free tier, configure BREVO_API_KEY to send emails over HTTPS."
            );
        }
        throw err;
    }
};
