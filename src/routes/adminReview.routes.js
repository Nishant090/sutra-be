import { Router } from "express";

import { protect } from "../middleware/user.middleware.js";
import { authorize } from "../middleware/role.middleware.js";

import {
    getAllReviews,
    setReviewStatus,
} from "../controller/adminReview.controller.js";

const router = Router();

// Admins only
router.use(protect, authorize("admin"));

router.get("/", getAllReviews);

// Hide or show a review
router.patch("/:reviewId/status", setReviewStatus);

export default router;