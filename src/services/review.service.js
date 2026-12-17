import mongoose from "mongoose";

import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import Review from "../models/review.model.js";
import { AppError } from "../utils/appError.js";

// ---------------------------------------------------------------
// Small helpers (exported so they can be tested)
// ---------------------------------------------------------------

// Show "Ram S." instead of the full name, to protect customers' privacy
export const displayName = (name) => {
    const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);

    if (parts.length === 0) return "Customer";
    if (parts.length === 1) return parts[0];

    return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
};

// 4.3333 -> 4.3
export const roundRating = (value) => Math.round(value * 10) / 10;

// A customer may review a product only after an order that contains it
// has been DELIVERED.
export const deliveredOrderFilter = (userId, productId) => ({
    userId,
    status: "delivered",
    "items.productId": productId,
});

// Average and number of VISIBLE reviews of one product
export const ratingStatsPipeline = (productObjectId) => [
    { $match: { productId: productObjectId, status: "visible" } },
    {
        $group: {
            _id: null,
            average: { $avg: "$rating" },
            count: { $sum: 1 },
        },
    },
];

// How many 1-star, 2-star ... 5-star reviews
export const distributionPipeline = (productObjectId) => [
    { $match: { productId: productObjectId, status: "visible" } },
    { $group: { _id: "$rating", count: { $sum: 1 } } },
];

// Turn the database rows into { average, count, distribution }
export const buildSummary = (statsRows, distributionRows) => {
    const stats = statsRows[0];

    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    for (const row of distributionRows) {
        distribution[row._id] = row.count;
    }

    return {
        average: stats ? roundRating(stats.average) : 0,
        count: stats?.count ?? 0,
        distribution,
    };
};

// The shape of a review that anyone can see
const publicReview = (review) => ({
    _id: review._id,
    rating: review.rating,
    title: review.title,
    comment: review.comment,
    authorName: displayName(review.userId?.name),
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
});

// The shape of a customer's own review (they also see its status)
const ownReview = (review) => ({
    _id: review._id,
    rating: review.rating,
    title: review.title,
    comment: review.comment,
    status: review.status,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
});

const toObjectId = (id) => new mongoose.Types.ObjectId(id);

// Read the live numbers for a product
const getSummary = async (productId) => {
    const id = toObjectId(productId);

    const [statsRows, distributionRows] = await Promise.all([
        Review.aggregate(ratingStatsPipeline(id)),
        Review.aggregate(distributionPipeline(id)),
    ]);

    return buildSummary(statsRows, distributionRows);
};

// Save the average on the product, so product cards can show stars
// without counting reviews every time.
const recalculateProductRating = async (productId) => {
    const [stats] = await Review.aggregate(
        ratingStatsPipeline(toObjectId(productId))
    );

    await Product.updateOne(
        { _id: productId },
        {
            $set: {
                ratingAverage: stats ? roundRating(stats.average) : 0,
                ratingCount: stats?.count ?? 0,
            },
        }
    );
};

const requireProduct = async (productId) => {
    const product = await Product.findById(productId).select("_id status");

    if (!product) {
        throw new AppError("Product not found", 404);
    }

    return product;
};

// ---------------------------------------------------------------
// Customers
// ---------------------------------------------------------------

// 1. Reviews of a product (public)
export const getProductReviews = async (productId, { page, limit }) => {

    await requireProduct(productId);

    const filter = { productId, status: "visible" };

    const [reviews, summary] = await Promise.all([
        Review.find(filter)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .populate("userId", "name"),
        getSummary(productId),
    ]);

    return {
        reviews: reviews.map(publicReview),
        summary,
        pagination: {
            page,
            limit,
            total: summary.count,
            totalPages: Math.max(1, Math.ceil(summary.count / limit)),
        },
    };
};

// 2. Can this customer review this product? Do they already have a review?
export const getMyReviewStatus = async (userId, productId) => {

    await requireProduct(productId);

    const [review, deliveredOrder] = await Promise.all([
        Review.findOne({ userId, productId }),
        Order.exists(deliveredOrderFilter(userId, productId)),
    ]);

    return {
        // "can write a NEW review"
        canReview: Boolean(deliveredOrder) && !review,
        hasPurchased: Boolean(deliveredOrder),
        review: review ? ownReview(review) : null,
    };
};

// 3. Write a review
export const createReview = async (userId, productId, data) => {

    await requireProduct(productId);

    const order = await Order.findOne(
        deliveredOrderFilter(userId, productId)
    ).select("_id");

    if (!order) {
        throw new AppError(
            "You can review a product after an order containing it has been delivered.",
            403
        );
    }

    let review;

    try {
        review = await Review.create({
            productId,
            userId,
            orderId: order._id,
            ...data,
        });
    } catch (error) {
        // The unique index caught a second review of the same product
        if (error.code === 11000) {
            throw new AppError("You have already reviewed this product", 409);
        }

        throw error;
    }

    await recalculateProductRating(productId);

    return ownReview(review);
};

// 4. Edit my review
export const updateReview = async (userId, reviewId, data) => {

    const review = await Review.findOne({ _id: reviewId, userId });

    if (!review) {
        throw new AppError("Review not found", 404);
    }

    Object.assign(review, data);
    await review.save();

    await recalculateProductRating(review.productId);

    return ownReview(review);
};

// 5. Delete my review
export const deleteReview = async (userId, reviewId) => {

    const review = await Review.findOneAndDelete({ _id: reviewId, userId });

    if (!review) {
        throw new AppError("Review not found", 404);
    }

    await recalculateProductRating(review.productId);
};

// ---------------------------------------------------------------
// Admin
// ---------------------------------------------------------------

// 6. All reviews, with the product and the customer
export const getAllReviews = async ({ status, page, limit }) => {

    const filter = status ? { status } : {};

    const [reviews, total] = await Promise.all([
        Review.find(filter)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .populate("userId", "name email")
            .populate("productId", "name images"),
        Review.countDocuments(filter),
    ]);

    return {
        reviews: reviews.map((review) => ({
            _id: review._id,
            rating: review.rating,
            title: review.title,
            comment: review.comment,
            status: review.status,
            createdAt: review.createdAt,
            customer: review.userId
                ? { name: review.userId.name, email: review.userId.email }
                : null,
            product: review.productId
                ? {
                      _id: review.productId._id,
                      name: review.productId.name,
                      imageUrl: review.productId.images?.[0]?.imageUrl ?? "",
                  }
                : null,
        })),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit)),
        },
    };
};

// 7. Hide or show a review
export const setReviewStatus = async (reviewId, status) => {

    const review = await Review.findByIdAndUpdate(
        reviewId,
        { $set: { status } },
        { returnDocument: "after" }
    );

    if (!review) {
        throw new AppError("Review not found", 404);
    }

    // Hidden reviews do not count towards the product's rating
    await recalculateProductRating(review.productId);

    return { _id: review._id, status: review.status };
};