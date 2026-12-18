
import Category from "../models/category.model.js";
import Product from "../models/product.model.js";
import { AppError } from "../utils/appError.js";

// Create a category
export const createCategory = async (data) => {
  const category = await Category.create(data);

  return category;
};

// Get all categories
export const getCategories = async () => {
  return await Category.find().sort({ name: 1 });
};

// Get a category by ID
export const getCategoryById = async (id) => {
  const category = await Category.findById(id);

  if (!category) {
    throw new AppError("Category not found", 404);
  }

  return category;
};

// Update a category
export const updateCategory = async (id, data) => {
  const category = await Category.findByIdAndUpdate(
    id,
    data,
    {
      returnDocument: "after",
      runValidators: true,
    }
  );

  if (!category) {
    throw new AppError("Category not found", 404);
  }

  return category;
};

// Delete a category
export const deleteCategory = async (id) => {
  const category = await Category.findById(id);

  if (!category) {
    throw new AppError("Category not found", 404);
  }

  const linkedProductsCount = await Product.countDocuments({ categoryId: id });
  if (linkedProductsCount > 0) {
    throw new AppError(
      "Cannot delete a category that still has products",
      409,
    );
  }

  await category.deleteOne();

  return { message: "Category deleted successfully" };
};
