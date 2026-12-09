
import { v2 as cloudinary } from "cloudinary";
import { env } from "./env.config.js";

// Check required environment variables
if (
  !env.cloudinaryName ||
  !env.cloudinaryApi ||
  !env.cloudinarySecret
) {
  throw new Error("Cloudinary environment variables are missing");
}


// Configure Cloudinary
cloudinary.config({
  cloud_name: env.cloudinaryName,
  api_key: env.cloudinaryApi,
  api_secret: env.cloudinarySecret,
});

export default cloudinary;
