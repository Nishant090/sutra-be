import { configDotenv } from "dotenv";
configDotenv();

export const env = {
  port: process.env.PORT,
  clientUrl: process.env.CLIENT_URL,
  mongoUri: process.env.MONGO_URL,
  jwtSecretAccess: process.env.JWT_SECRET_ACCESS,
  jwtSecretRefresh: process.env.JWT_SECRET_REFRESH,
  emailUser: process.env.SMTP_USER,
  emailPass: process.env.SMTP_PASS,
  cloudinaryName:process.env.CLOUDINARY_CLOUD_NAME,
  cloudinaryApi:process.env.CLOUDINARY_API_KEY,
  cloudinarySecret:process.env.CLOUDINARY_API_SECRET,

  
};
