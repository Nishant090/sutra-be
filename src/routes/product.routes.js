import { Router } from "express";

import upload from "../middleware/upload.middleware.js";

import {
    createProduct,
    getProducts,
    getProductById,
    getAdminProducts,
    updateProduct,
    deleteProduct,
} from "../controller/product.controller.js";

import { protect } from "../middleware/user.middleware.js";
import { authorize } from "../middleware/role.middleware.js";

const router = Router();



// Get all products
router.get("/", getProducts);

// Admin-only routes
router.get(
    "/admin",
    protect,
    authorize("admin"),
    getAdminProducts
);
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

// Get one product
router.get("/:id", getProductById);
export default router;