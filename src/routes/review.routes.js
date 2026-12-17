import { Router } from "express";

import { protect } from "../middleware/user.middleware.js";

import {
    getProductReviews,
    getMyReviewStatus,
    createReview,
    updateReview,
    deleteReview,
} from "../controller/review.controller.js";

const router = Router();

// Anyone can read the reviews of a product
router.get("/product/:productId", getProductReviews);

// Everything below needs a logged-in customer
router.get("/product/:productId/mine", protect, getMyReviewStatus);
router.post("/product/:productId", protect, createReview);

router.patch("/:reviewId", protect, updateReview);
router.delete("/:reviewId", protect, deleteReview);

export default router;