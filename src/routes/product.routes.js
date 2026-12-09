import { Router } from "express";

import upload from "../middleware/upload.middleware.js";

import {
    createProduct,
    getProducts,
    getProductById,
    updateProduct,
    deleteProduct,
} from "../controller/product.controller.js";

import { protect } from "../middleware/user.middleware.js";
import { authorize } from "../middleware/role.middleware.js";

const router = Router();


// Public routes

// Get all products
router.get("/", getProducts);

// Get one product
router.get("/:id", getProductById);


// Admin-only routes

// Create product
router.post(
    "/",
    protect,
    authorize("admin"),
    upload.array("images", 10),
    createProduct
);

// Update product
router.patch(
    "/:id",
    protect,
    authorize("admin"),
    upload.array("images", 10),
    updateProduct
);

// Delete product
router.delete(
    "/:id",
    protect,
    authorize("admin"),
    deleteProduct
);

export default router;