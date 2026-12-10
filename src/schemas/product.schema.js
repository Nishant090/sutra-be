import { z } from "zod";

// Product Variant Schema
const variantSchema = z.object({

    sku: z
        .string()
        .trim()
        .toUpperCase()
        .min(1, "SKU is required")
        .max(50, "SKU cannot exceed 50 characters")
        .regex(
            /^[A-Z0-9_-]+$/,
            "SKU can only contain letters, numbers, hyphens and underscores"
        ),

    attributes: z
        .record(z.string(), z.string())
        .refine(
            (attributes) => Object.keys(attributes).length > 0,
            "At least one variant attribute is required"
        )
        .refine(
            (attributes) =>
                Object.entries(attributes).every(
                    ([key, value]) =>
                        key.trim().length > 0 &&
                        value.trim().length > 0
                ),
            "Attribute names and values cannot be empty"
        ),

    price: z
        .coerce
        .number()
        .min(0, "Price cannot be negative"),

    quantity: z
        .coerce
        .number()
        .int("Quantity must be an integer")
        .min(0, "Quantity cannot be negative"),

});


// Variants Array Schema
const variantsSchema = z
    .array(variantSchema)
    .min(1, "At least one product variant is required")
    .superRefine((variants, ctx) => {

        const skuSet = new Set();
        const combinationSet = new Set();

        variants.forEach((variant, index) => {

            // Check duplicate SKU
            if (skuSet.has(variant.sku)) {
                ctx.addIssue({
                    code: "custom",
                    message: "Duplicate SKU found",
                    path: [index, "sku"],
                });
            }

            skuSet.add(variant.sku);


            // Check duplicate attribute combinations
            const combination = JSON.stringify(
                Object.entries(variant.attributes)
                    .map(([key, value]) => [
                        key.trim().toLowerCase(),
                        value.trim().toLowerCase()
                    ])
                    .sort(([a], [b]) => a.localeCompare(b))
            );

            if (combinationSet.has(combination)) {
                ctx.addIssue({
                    code: "custom",
                    message: "Duplicate variant combination found",
                    path: [index, "attributes"],
                });
            }

            combinationSet.add(combination);

        });

    });


// Create Product Schema
const baseProductSchema = z.object({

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

    variants: variantsSchema,

    status: z
        .enum(["active", "inactive"])
        .optional()
        .default("active"),

});


// Create Product
export const createProductSchema = baseProductSchema;


// Update Product
export const updateProductSchema = baseProductSchema
    .partial()
    .refine(
        (data) => Object.keys(data).length > 0,
        "At least one field is required to update a product"
    );


// Query string for GET /api/v1/products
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