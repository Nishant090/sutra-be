
import * as categoryServices from "../services/category.service.js";

import {
  createCategorySchema,
  updateCategorySchema,
} from "../schemas/category.schema.js";

import {
  uploadImage,
  deleteImage,
} from "../services/upload.service.js";

import { AppError } from "../utils/appError.js";

// Helper: Clean up an uploaded image if database operation fails
const cleanupImage = async (publicId) => {
  if (!publicId) return;

  try {
    await deleteImage(publicId);
  } catch (error) {
    console.error("Failed to clean up Cloudinary image:", error);
  }
};

// POST: Create a category
export const createCategory = async (req, res, next) => {
  let uploadedImage;

  try {
    // Validate category data
    const result = createCategorySchema.safeParse(req.body);

    if (!result.success) {
      return next(result.error);
    }

    // Upload image if provided
    if (req.file) {
      uploadedImage = await uploadImage(
        req.file.buffer,
        "sutra/categories"
      );
    }

    // Save category in MongoDB
    const category = await categoryServices.createCategory({
      ...result.data,
      imageUrl: uploadedImage?.imageUrl || "",
      imagePublicId: uploadedImage?.publicId || "",
    });

    return res.status(201).json({
      success: true,
      message: "Category created successfully",
      category,
    });
  } catch (error) {
    // Remove uploaded image if category creation fails
    if (uploadedImage) {
      await cleanupImage(uploadedImage.publicId);
    }

    next(error);
  }
};

// GET: Get all categories
export const getCategories = async (req, res, next) => {
  try {
    const categories = await categoryServices.getCategories();

    return res.status(200).json({
      success: true,
      count: categories.length,
      categories,
    });
  } catch (error) {
    next(error);
  }
};

// GET: Get a category by ID
export const getCategoryById = async (req, res, next) => {
  try {
    const category = await categoryServices.getCategoryById(
      req.params.id
    );

    return res.status(200).json({
      success: true,
      category,
    });
  } catch (error) {
    next(error);
  }
};

// PATCH: Update a category
export const updateCategory = async (req, res, next) => {
  let uploadedImage;
  let databaseUpdated = false;

  try {
    // Validate category data
    const result = updateCategorySchema.safeParse(req.body);

    if (!result.success) {
      return next(result.error);
    }

    // Check if text fields or image were provided
    if (Object.keys(result.data).length === 0 && !req.file) {
      return next(
        new AppError("At least one field or image is required", 400)
      );
    }

    // Find existing category
    const existingCategory = await categoryServices.getCategoryById(
      req.params.id
    );

    // Upload new image if provided
    if (req.file) {
      uploadedImage = await uploadImage(
        req.file.buffer,
        "sutra/categories"
      );
    }

    // Prepare updated category data
    const updateData = {
      ...result.data,
    };

    if (uploadedImage) {
      updateData.imageUrl = uploadedImage.imageUrl;
      updateData.imagePublicId = uploadedImage.publicId;
    }

    // Update MongoDB
    const category = await categoryServices.updateCategory(
      req.params.id,
      updateData
    );

    databaseUpdated = true;

    // Delete old image after successful database update
    if (uploadedImage && existingCategory.imagePublicId) {
      await cleanupImage(existingCategory.imagePublicId);
    }

    return res.status(200).json({
      success: true,
      message: "Category updated successfully",
      category,
    });
  } catch (error) {
    // Roll back new image if database update failed
    if (uploadedImage && !databaseUpdated) {
      await cleanupImage(uploadedImage.publicId);
    }

    next(error);
  }
};

// DELETE: Delete a category
export const deleteCategory = async (req, res, next) => {
  try {
    // Find existing category
    const category = await categoryServices.getCategoryById(
      req.params.id
    );

    // Delete category from MongoDB first
    await categoryServices.deleteCategory(req.params.id);

    // Delete associated Cloudinary image
    if (category.imagePublicId) {
      await cleanupImage(category.imagePublicId);
    }

    return res.status(200).json({
      success: true,
      message: "Category deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
