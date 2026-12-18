import nodemailer from "nodemailer";
import { env } from "./env.config.js";

// Configurable SMTP transport for real mail delivery (Gmail, Brevo, Resend, SES, etc.)
export const transport = nodemailer.createTransport({
  host: env.smtpHost,
  port: env.smtpPort,
  secure: env.smtpSecure, // true for 465, false for 587 (STARTTLS)
  auth: {
    user: env.emailUser,
    pass: env.emailPass,
  },
});