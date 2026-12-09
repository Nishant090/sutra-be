import multer from "multer";
import { AppError } from "../utils/appError.js";

// Store uploaded files in memory
const storage = multer.memoryStorage();

// Allow only specific image formats
const fileFilter = (req, file, cb) => {
    const allowedMimeTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
    ];

    if (allowedMimeTypes.includes(file.mimetype)) {
        return cb(null, true);
    }

    return cb(
        new AppError(
            "Only JPEG, PNG, and WebP images are allowed",
            400
        )
    );
};

// Configure Multer
const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB per image
        files: 10,                 // Maximum 10 images
    },
});

export default upload;