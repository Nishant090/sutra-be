
import { Readable } from "node:stream";

import cloudinary from "../config/cloudinary.js";
import { AppError } from "../utils/appError.js";

// Upload an image to Cloudinary
export const uploadImage = async (buffer, folder = "sutra") => {
  if (!buffer) {
    throw new AppError("Image file is required", 400);
  }

  return new Promise((resolve, reject) => {
    const source = Readable.from([buffer]);

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        if (!result) {
          return reject(new Error("Cloudinary returned no upload result"));
        }

        resolve({
          imageUrl: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    source.on("error", reject);
    uploadStream.on("error", reject);

    source.pipe(uploadStream);
  });
};

// Delete an image from Cloudinary
export const deleteImage = async (publicId) => {
  if (!publicId) return;

  return await cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
  });
};
