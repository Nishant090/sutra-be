import Product from "../models/product.model.js";
import Category from "../models/category.model.js";
import mongoose from "mongoose";
import Review from "../models/review.model.js";
import { AppError } from "../utils/appError.js";


// Helper: Check whether category exists
const checkCategory = async (categoryId) => {

    const category = await Category.findById(categoryId);

    if (!category) {
        throw new AppError("Category not found", 404);
    }

};


// Helper: Check SKU uniqueness across products
const checkDuplicateSKUs = async (variants, excludeProductId = null) => {

    if (!variants) return;

    const skus = variants.map((variant) =>
        variant.sku.trim().toUpperCase()
    );

    const query = {
        "variants.sku": { $in: skus },
    };

    // Exclude current product during updates
    if (excludeProductId) {
        query._id = { $ne: excludeProductId };
    }

    const existingProduct = await Product.findOne(query);

    if (existingProduct) {
        throw new AppError(
            "One or more SKUs are already assigned to another product",
            409
        );
    }

};


// 1. Create Product
export const createProduct = async (data) => {

    // Check category
    await checkCategory(data.categoryId);

    // Check SKU uniqueness
    await checkDuplicateSKUs(data.variants);

    // Create product
    const product = await Product.create(data);

    return product;

};


// 2. Get All Products
export const getProducts = async (
    filters = {},
    options = {}
) => {

    const {
        status,
        categoryId,
        search,
        sort = "newest",
        limit,
    } = filters;

    const { includeInactive = false } = options;

    // Build MongoDB query
    const query = {};

    // Public users can only see active products
    if (includeInactive) {

        if (status) {
            query.status = status;
        }

    } else {

        query.status = "active";

    }

    if (categoryId) {
        query.categoryId = categoryId;
    }

    if (search) {

        const escapeRegex = (text) =>
            text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        query.name = {
            $regex: escapeRegex(search),
            $options: "i",
        };

    }


    // Newest products first
    if (sort === "newest") {

        let request = Product.find(query)
            .populate("categoryId", "name")
            .sort({ createdAt: -1 });

        if (limit) {
            request = request.limit(limit);
        }

        return await request;

    }


    // Price sorting using the lowest variant price
    const pipeline = [

        {
            $match: {
                ...query,
                categoryId: categoryId
                    ? new mongoose.Types.ObjectId(categoryId)
                    : { $exists: true },
            },
        },

        {
            $addFields: {
                minimumPrice: {
                    $min: "$variants.price",
                },
            },
        },

        {
            $sort: {
                minimumPrice: sort === "price_asc" ? 1 : -1,
                _id: 1,
            },
        },

    ];

    if (limit) {
        pipeline.push({
            $limit: limit,
        });
    }

    const products = await Product.aggregate(pipeline);

    // Populate category information
    await Product.populate(products, {
        path: "categoryId",
        select: "name",
    });

    return products;

};


// 3. Get Product By ID
export const getProductById = async (
    id,
    options = {}
) => {

    const { includeInactive = false } = options;

    const product = await Product.findById(id)
        .populate("categoryId", "name");

    if (!product) {
        throw new AppError("Product not found", 404);
    }

    // Hide inactive products from public users
    if (!includeInactive && product.status !== "active") {
        throw new AppError("Product not found", 404);
    }

    return product;

};


// 4. Update Product
export const updateProduct = async (id, data) => {

    const product = await Product.findById(id);

    if (!product) {
        throw new AppError("Product not found", 404);
    }

    // Check category if changed
    if (data.categoryId) {
        await checkCategory(data.categoryId);
    }

    // Check SKU uniqueness if variants are updated
    if (data.variants) {
        await checkDuplicateSKUs(data.variants, id);
    }

    // Update product fields
    Object.assign(product, data);

    await product.save();

    return product;

};


// 5. Delete Product
export const deleteProduct = async (id) => {

    const product = await Product.findById(id);

    if (!product) {
        throw new AppError("Product not found", 404);
    }

    await product.deleteOne();

    // Its reviews have no product to belong to any more
    await Review.deleteMany({ productId: id });

    return product;

};