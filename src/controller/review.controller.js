import mongoose from "mongoose";

import * as reviewServices from "../services/review.service.js";

import {
    createReviewSchema,
    updateReviewSchema,
    reviewListQuerySchema,
} from "../schemas/review.schema.js";

import { AppError } from "../utils/appError.js";

// Stops the request early if an ID in the URL is not a real ID
const invalidId = (id) => !mongoose.isValidObjectId(id);


// 1. Reviews of a product (public)
export const getProductReviews = async (req, res, next) => {

    try {

        const { productId } = req.params;

        if (invalidId(productId)) {
            return next(new AppError("Invalid product ID", 400));
        }

        const query = reviewListQuerySchema.safeParse(req.query);

        if (!query.success) {
            return next(query.error);
        }

        const data = await reviewServices.getProductReviews(
            productId,
            query.data
        );

        return res.status(200).json({
            success: true,
            message: "Reviews retrieved successfully",
            ...data,
        });

    } catch (error) {
        next(error);
    }

};


// 2. My review status for a product
export const getMyReviewStatus = async (req, res, next) => {

    try {

        const { productId } = req.params;

        if (invalidId(productId)) {
            return next(new AppError("Invalid product ID", 400));
        }

        const status = await reviewServices.getMyReviewStatus(
            req.user._id,
            productId
        );

        return res.status(200).json({
            success: true,
            message: "Review status retrieved successfully",
            ...status,
        });

    } catch (error) {
        next(error);
    }

};


// 3. Write a review
export const createReview = async (req, res, next) => {

    try {

        const { productId } = req.params;

        if (invalidId(productId)) {
            return next(new AppError("Invalid product ID", 400));
        }

        const result = createReviewSchema.safeParse(req.body);

        if (!result.success) {
            return next(result.error);
        }

        const review = await reviewServices.createReview(
            req.user._id,
            productId,
            result.data
        );

        return res.status(201).json({
            success: true,
            message: "Thank you! Your review has been posted.",
            review,
        });

    } catch (error) {
        next(error);
    }

};


// 4. Edit my review
export const updateReview = async (req, res, next) => {

    try {

        const { reviewId } = req.params;

        if (invalidId(reviewId)) {
            return next(new AppError("Invalid review ID", 400));
        }

        const result = updateReviewSchema.safeParse(req.body);

        if (!result.success) {
            return next(result.error);
        }

        const review = await reviewServices.updateReview(
            req.user._id,
            reviewId,
            result.data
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


// 5. Delete my review
export const deleteReview = async (req, res, next) => {

    try {

        const { reviewId } = req.params;

        if (invalidId(reviewId)) {
            return next(new AppError("Invalid review ID", 400));
        }

        await reviewServices.deleteReview(req.user._id, reviewId);

        return res.status(200).json({
            success: true,
            message: "Review deleted successfully",
        });

    } catch (error) {
        next(error);
    }

};