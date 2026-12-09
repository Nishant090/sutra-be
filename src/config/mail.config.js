import nodemailer from "nodemailer";
import { env } from "./env.config.js";

// Mailtrap sandbox: emails are caught inside Mailtrap and never delivered
// to real inboxes. Good for testing.
export const transport = nodemailer.createTransport({
  host: "sandbox.smtp.mailtrap.io",
  port: 2525,
  auth: {
    user: env.emailUser,
    pass: env.emailPass,
  },
});