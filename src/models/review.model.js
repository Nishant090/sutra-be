import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // The delivered order that proves this customer bought the product
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },

    rating: {
      type: Number,
      required: [true, "Rating is required"],
      min: [1, "Rating must be at least 1"],
      max: [5, "Rating cannot be more than 5"],
      validate: {
        validator: Number.isInteger,
        message: "Rating must be a whole number",
      },
    },

    title: {
      type: String,
      trim: true,
      maxlength: [80, "Title cannot exceed 80 characters"],
      default: "",
    },

    comment: {
      type: String,
      trim: true,
      maxlength: [1000, "Review cannot exceed 1000 characters"],
      default: "",
    },

    // The admin can hide an abusive review. Hidden reviews are not shown
    // and do not count towards the product's rating.
    status: {
      type: String,
      enum: ["visible", "hidden"],
      default: "visible",
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// One review per customer per product (the database enforces it)
reviewSchema.index({ userId: 1, productId: 1 }, { unique: true });

// Fast "reviews of this product, newest first"
reviewSchema.index({ productId: 1, status: 1, createdAt: -1 });

const Review = mongoose.model("Review", reviewSchema);

export default Review;