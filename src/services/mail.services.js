import { transport } from "../config/mail.config.js";
import {env}  from "../config/env.config.js";
import { verificationEmail } from "../templates/verificationEmail.js";
import { forgotPasswordEmail } from "../templates/forgotpasswordEmail.js";

// The frontend address. Change this when you deploy the site.
const CLIENT_URL = env.clientUrl || "http://localhost:5173";
const FROM_ADDRESS = env.smtpFrom || `"Sutra" <${env.emailUser || "no-reply@sutra.com"}>`;

export const sendVerificationMail = async (user) => {
  // The link opens a page in the FRONTEND (see frontend/src/pages/auth/VerifyEmail.tsx)
  const verificationUrl = `${CLIENT_URL}/verify-email/${user.verificationToken}`;

  // "await" makes failures throw an error instead of being silently ignored
  const info = await transport.sendMail({
    from: FROM_ADDRESS,
    to: user.email,
    subject: "Verify your email",
    html: await verificationEmail(user.name, verificationUrl),
  });

  console.log("Verification email sent to %s (id: %s)", user.email, info.messageId);
};

// "token" is the real token. Only its hash is saved in the database.
export const sendPasswordResetMail = async (user, token) => {
  // The link opens a page in the FRONTEND (see frontend/src/pages/auth/ResetPassword.tsx)
  const resetUrl = `${CLIENT_URL}/reset-password/${token}`;

  const info = await transport.sendMail({
    from: FROM_ADDRESS,
    to: user.email,
    subject: "Reset your password",
    html: await forgotPasswordEmail(user.name, resetUrl),
  });

  console.log("Password reset email sent to %s (id: %s)", user.email, info.messageId);
};