
import { Router } from "express";

import { protect } from "../middleware/user.middleware.js";

import {
    getCart,
    addCartItem,
    updateCartItem,
    removeCartItem,
    clearCart,
} from "../controller/cart.controller.js";

const router = Router();

// All cart routes require authentication
router.use(protect);

// Get cart
router.get("/", getCart);

// Add item
router.post("/items", addCartItem);

// Update item quantity
router.patch(
    "/items/:productId/:variantSku",
    updateCartItem
);

// Remove one item
router.delete(
    "/items/:productId/:variantSku",
    removeCartItem
);

// Clear entire cart
router.delete("/", clearCart);

export default router;
