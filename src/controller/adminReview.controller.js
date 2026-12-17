import mongoose from "mongoose";

import * as reviewServices from "../services/review.service.js";

import {
    adminReviewListSchema,
    reviewStatusSchema,
} from "../schemas/review.schema.js";

import { AppError } from "../utils/appError.js";


// 1. All reviews
export const getAllReviews = async (req, res, next) => {

    try {

        const query = adminReviewListSchema.safeParse(req.query);

        if (!query.success) {
            return next(query.error);
        }

        const data = await reviewServices.getAllReviews(query.data);

        return res.status(200).json({
            success: true,
            message: "Reviews retrieved successfully",
            ...data,
        });

    } catch (error) {
        next(error);
    }

};


// 2. Hide or show a review
export const setReviewStatus = async (req, res, next) => {

    try {

        const { reviewId } = req.params;

        if (!mongoose.isValidObjectId(reviewId)) {
            return next(new AppError("Invalid review ID", 400));
        }

        const result = reviewStatusSchema.safeParse(req.body);

        if (!result.success) {
            return next(result.error);
        }

        const review = await reviewServices.setReviewStatus(
            reviewId,
            result.data.status
        );

        return res.status(200).json({
            success: true,
            message: "Review updated successfully",
            review,
        });

    } catch (error) {
        next(error);
    }

};