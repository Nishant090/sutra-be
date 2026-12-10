
import * as productServices from "../services/product.service.js";

import {
    createProductSchema,
    updateProductSchema,
    productQuerySchema,
} from "../schemas/product.schema.js";

import {
    uploadImage,
    deleteImage,
} from "../services/upload.service.js";

import { AppError } from "../utils/appError.js";


// Helper: Parse JSON fields received through FormData
const parseProductBody = (body) => {

    const parsedBody = { ...body };

    if (typeof parsedBody.variants === "string") {

        try {
            parsedBody.variants = JSON.parse(parsedBody.variants);
        } catch {
            throw new AppError("Invalid variants JSON format", 400);
        }

    }

    return parsedBody;

};


// Helper: Delete uploaded images from Cloudinary
const cleanupImages = async (images) => {

    for (const image of images) {

        if (!image.imagePublicId) continue;

        try {
            await deleteImage(image.imagePublicId);
        } catch (error) {
            console.error("Failed to delete Cloudinary image:", error);
        }

    }

};


// Helper: Upload multiple images to Cloudinary concurrently
const uploadProductImages = async (files) => {

    const results = await Promise.allSettled(
        files.map((file) => uploadImage(file.buffer, "sutra/products"))
    );

    const uploadedImages = [];
    let firstError = null;

    for (const result of results) {

        if (result.status === "fulfilled") {

            uploadedImages.push({
                imageUrl: result.value.imageUrl,
                imagePublicId: result.value.publicId,
            });

        } else if (!firstError) {

            firstError = result.reason;

        }

    }

    // Clean up successful uploads if any upload failed
    if (firstError) {
        await cleanupImages(uploadedImages);
        throw firstError;
    }

    return uploadedImages;

};


// 1. Create Product
export const createProduct = async (req, res, next) => {

    let uploadedImages = [];

    try {

        // Parse FormData fields
        const parsedBody = parseProductBody(req.body);

        // Validate product data
        const result = createProductSchema.safeParse(parsedBody);

        if (!result.success) {
            return next(result.error);
        }

        // Upload product images
        if (req.files && req.files.length > 0) {
            uploadedImages = await uploadProductImages(req.files);
        }

        // Save product in MongoDB
        const product = await productServices.createProduct({
            ...result.data,
            images: uploadedImages,
        });

        return res.status(201).json({
            success: true,
            message: "Product created successfully",
            product,
        });

    } catch (error) {

        // Remove uploaded images if product creation fails
        await cleanupImages(uploadedImages);

        next(error);

    }

};


// 2. Get All Products
export const getProducts = async (req, res, next) => {

    try {

        const result = productQuerySchema.safeParse(req.query);

        if (!result.success) {
            return next(result.error);
        }

        const products = await productServices.getProducts(result.data);

        return res.status(200).json({
            success: true,
            count: products.length,
            products,
        });

    } catch (error) {

        next(error);

    }

};


// 3. Get Product By ID
export const getProductById = async (req, res, next) => {

    try {

        const product = await productServices.getProductById(
            req.params.id
        );

        return res.status(200).json({
            success: true,
            product,
        });

    } catch (error) {

        next(error);

    }

};


// 4. Get Admin Products
export const getAdminProducts = async (req, res, next) => {

    try {

        const result = productQuerySchema.safeParse(req.query);

        if (!result.success) {
            return next(result.error);
        }

        const products = await productServices.getProducts(
            result.data,
            { includeInactive: true }
        );

        return res.status(200).json({
            success: true,
            count: products.length,
            products,
        });

    } catch (error) {

        next(error);

    }

};


// 5. Update Product
export const updateProduct = async (req, res, next) => {

    let uploadedImages = [];
    let databaseUpdated = false;

    try {

        // Check whether text fields or images were provided
        const hasBody = Object.keys(req.body || {}).length > 0;
        const hasFiles = req.files && req.files.length > 0;

        if (!hasBody && !hasFiles) {

            return next(
                new AppError(
                    "At least one field or image is required",
                    400
                )
            );

        }

        // Validate text fields if provided
        let updateData = {};

        if (hasBody) {

            // Parse FormData fields
            const parsedBody = parseProductBody(req.body);

            const result = updateProductSchema.safeParse(parsedBody);

            if (!result.success) {
                return next(result.error);
            }

            updateData = result.data;

        }

        // Get existing product
        const existingProduct = await productServices.getProductById(
            req.params.id,
            { includeInactive: true }
        );

        // Upload new images if provided
        if (hasFiles) {

            uploadedImages = await uploadProductImages(req.files);

            // Replace existing image gallery
            updateData.images = uploadedImages;

        }

        // Update product in MongoDB
        const product = await productServices.updateProduct(
            req.params.id,
            updateData
        );

        databaseUpdated = true;

        // Delete old images after successful database update
        if (hasFiles) {
            await cleanupImages(existingProduct.images || []);
        }

        return res.status(200).json({
            success: true,
            message: "Product updated successfully",
            product,
        });

    } catch (error) {

        // Clean up new images if database update fails
        if (!databaseUpdated) {
            await cleanupImages(uploadedImages);
        }

        next(error);

    }

};


// 6. Delete Product
export const deleteProduct = async (req, res, next) => {

    try {

        // Get product before deleting it
        const product = await productServices.getProductById(
            req.params.id,
            { includeInactive: true }
        );

        // Delete product from MongoDB
        await productServices.deleteProduct(req.params.id);

        // Delete associated Cloudinary images
        await cleanupImages(product.images || []);

        return res.status(200).json({
            success: true,
            message: "Product deleted successfully",
        });

    } catch (error) {

        next(error);

    }

};