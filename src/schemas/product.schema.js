import { z } from "zod";

// Create Product Schema
export const createProductSchema = z.object({

    name: z
        .string()
        .trim()
        .min(2, "Product name must be at least 2 characters")
        .max(80, "Product name cannot exceed 80 characters"),

    description: z
        .string()
        .trim()
        .max(500, "Description cannot exceed 500 characters")
        .optional()
        .default(""),

    categoryId: z
        .string()
        .regex(/^[0-9a-fA-F]{24}$/, "Invalid category ID"),

    brand: z
        .string()
        .trim()
        .optional()
        .default(""),

    price: z
        .coerce
        .number()
        .min(0, "Price cannot be negative"),

    quantity: z
        .coerce
        .number()
        .int("Quantity must be an integer")
        .min(0, "Quantity cannot be negative"),

    status: z
        .enum(["active", "inactive"])
        .optional()
        .default("active"),

});


// Update Product Schema
export const updateProductSchema = createProductSchema
    .partial()
    .refine(
        (data) => Object.keys(data).length > 0,
        "At least one field is required to update a product"
    );

// Query string for GET /api/v1/products
// Example: /api/v1/products?status=active&categoryId=...&sort=newest&limit=8
export const productQuerySchema = z.object({

    status: z
        .enum(["active", "inactive"])
        .optional(),

    categoryId: z
        .string()
        .regex(/^[0-9a-fA-F]{24}$/, "Invalid category ID")
        .optional(),

    search: z
        .string()
        .trim()
        .max(80, "Search text is too long")
        .optional(),

    sort: z
        .enum(["newest", "price_asc", "price_desc"])
        .optional()
        .default("newest"),

    limit: z
        .coerce
        .number()
        .int("Limit must be an integer")
        .min(1, "Limit must be at least 1")
        .max(50, "Limit cannot exceed 50")
        .optional(),

});
