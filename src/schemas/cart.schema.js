
import { z } from "zod";

// Validate adding a product to the cart
export const addCartItemSchema = z.object({

    productId: z
        .string()
        .regex(
            /^[0-9a-fA-F]{24}$/,
            "Invalid product ID"
        ),

    variantSku: z
        .string()
        .trim()
        .toUpperCase()
        .min(1, "Variant SKU is required")
        .max(50, "SKU cannot exceed 50 characters")
        .regex(
            /^[A-Z0-9_-]+$/,
            "Invalid SKU format"
        ),

    quantity: z
        .coerce
        .number()
        .int("Quantity must be an integer")
        .min(1, "Quantity must be at least 1")
        .default(1),

});


// Validate updating cart quantity
export const updateCartItemSchema = z.object({

    quantity: z
        .coerce
        .number()
        .int("Quantity must be an integer")
        .min(1, "Quantity must be at least 1"),

});
