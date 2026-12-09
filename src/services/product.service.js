import Product from "../models/product.model.js";
import Category from "../models/category.model.js";
import { AppError } from "../utils/appError.js";


// 1. Create a product
export const createProduct = async (data) => {

    // Check whether the category exists
    const category = await Category.findById(data.categoryId);

    if (!category) {
        throw new AppError("Category not found", 404);
    }

    // Create product
    const product = await Product.create(data);

    return product;
};


// 2. Get all products (optional filters)
const SORT_OPTIONS = {
    newest: { createdAt: -1 },
    price_asc: { price: 1 },
    price_desc: { price: -1 },
};

// Make user text safe to use inside a regular expression
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const getProducts = async (filters = {}) => {

    const { status, categoryId, search, sort = "newest", limit } = filters;

    // Build the MongoDB filter only from the values we received
    const query = {};

    if (status) query.status = status;
    if (categoryId) query.categoryId = categoryId;
    if (search) query.name = { $regex: escapeRegex(search), $options: "i" };

    let request = Product.find(query)
        .populate("categoryId", "name")
        .sort(SORT_OPTIONS[sort]);

    if (limit) request = request.limit(limit);

    return await request;

};


// 3. Get a product by ID
export const getProductById = async (id) => {

    const product = await Product.findById(id)
        .populate("categoryId", "name");

    if (!product) {
        throw new AppError("Product not found", 404);
    }

    return product;
};


// 4. Update a product
export const updateProduct = async (id, data) => {

    const product = await Product.findById(id);

    if (!product) {
        throw new AppError("Product not found", 404);
    }

    // Check category only if categoryId is being changed
    if (data.categoryId) {

        const category = await Category.findById(data.categoryId);

        if (!category) {
            throw new AppError("Category not found", 404);
        }

    }

    // Update product fields
    Object.assign(product, data);

    // Save updated product
    await product.save();

    return product;
};


// 5. Delete a product
export const deleteProduct = async (id) => {

    const product = await Product.findById(id);

    if (!product) {
        throw new AppError("Product not found", 404);
    }

    await product.deleteOne();

    return product;
};