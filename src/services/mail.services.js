import { transport } from "../config/mail.config.js";
import {env}  from "../config/env.config.js";
import { verificationEmail } from "../templates/verificationEmail.js";

// The frontend address. Change this when you deploy the site.
const CLIENT_URL = env.clientUrl || "http://localhost:5173";

export const sendVerificationMail = async (user) => {
  // The link opens a page in the FRONTEND (see frontend/src/pages/auth/VerifyEmail.tsx)
  const verificationUrl = `${CLIENT_URL}/verify-email/${user.verificationToken}`;

  // "await" makes failures throw an error instead of being silently ignored
  const info = await transport.sendMail({
    from: '"Sutra" <no-reply@sutra.com>', // Mailtrap accepts any sender
    to: user.email,
    subject: "Verify your email",
    html: await verificationEmail(user.name, verificationUrl),
  });

  console.log("Verification email sent to %s (id: %s)", user.email, info.messageId);
};