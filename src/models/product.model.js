import mongoose from "mongoose";

// Product Variant Schema
const variantSchema = new mongoose.Schema(
    {
        sku: {
            type: String,
            required: [true, "SKU is required"],
            trim: true,
            uppercase: true,
        },

        attributes: {
            type: Map,
            of: String,
            required: true,
        },

        price: {
            type: Number,
            required: [true, "Variant price is required"],
            min: [0, "Price cannot be negative"],
        },

        quantity: {
            type: Number,
            required: [true, "Variant quantity is required"],
            min: [0, "Quantity cannot be negative"],
            validate: {
                validator: Number.isInteger,
                message: "Quantity must be an integer",
            },
        },
    },
    {
        timestamps: false,
    }
);


// Main Product Schema
const productSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Product name is required"],
            trim: true,
            minlength: [2, "Product name must be at least 2 characters"],
            maxlength: [80, "Product name cannot exceed 80 characters"],
        },

        description: {
            type: String,
            trim: true,
            maxlength: [500, "Description cannot exceed 500 characters"],
            default: "",
        },

        categoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Category",
            required: [true, "Product category is required"],
        },

        brand: {
            type: String,
            trim: true,
            default: "",
        },

        images: [
            {
                imageUrl: {
                    type: String,
                    required: true,
                },

                imagePublicId: {
                    type: String,
                    required: true,
                },
            },
        ],

        variants: {
            type: [variantSchema],
            default: [],
        },

        status: {
            type: String,
            enum: ["active", "inactive"],
            default: "active",
        },

        // Kept up to date by the review service (see review.service.js).
        // Saved here so product cards can show stars without counting reviews.
        ratingAverage: {
            type: Number,
            default: 0,
        },

        ratingCount: {
            type: Number,
            default: 0,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);


const Product = mongoose.model("Product", productSchema);

export default Product;