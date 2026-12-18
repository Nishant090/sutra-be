import { configDotenv } from "dotenv";
configDotenv();

export const env = {
  port: process.env.PORT,
  clientUrl: process.env.CLIENT_URL,
  mongoUri: process.env.MONGO_URL,
  jwtSecretAccess: process.env.JWT_SECRET_ACCESS,
  jwtSecretRefresh: process.env.JWT_SECRET_REFRESH,
  smtpHost: process.env.SMTP_HOST,
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpSecure: process.env.SMTP_SECURE === "true",
  emailUser: process.env.SMTP_USER,
  emailPass: process.env.SMTP_PASS,
  smtpFrom: process.env.SMTP_FROM,
  cloudinaryName:process.env.CLOUDINARY_CLOUD_NAME,
  cloudinaryApi:process.env.CLOUDINARY_API_KEY,
  cloudinarySecret:process.env.CLOUDINARY_API_SECRET,
  paybridgeApiKey: process.env.PAYBRIDGENP_API_KEY,
  paybridgeBaseUrl:
    process.env.PAYBRIDGENP_BASE_URL || "https://api.paybridgenp.com/v1",
};
