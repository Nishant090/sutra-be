import { Router } from "express";

import { protect } from "../middleware/user.middleware.js";

import {
    createOrder,
    getMyOrders,
    getMyOrderById,
    startKhaltiPayment,
    verifyKhaltiPayment,
} from "../controller/order.controller.js";

const router = Router();

// All order routes require authentication
router.use(protect);

// Place an order
router.post("/", createOrder);

// Get my orders
router.get("/", getMyOrders);

// Verify a Khalti payment (after the customer returns from Khalti)
router.post("/khalti/verify", verifyKhaltiPayment);

// Get one of my orders
router.get("/:orderId", getMyOrderById);

// Start Khalti payment for one of my orders
router.post("/:orderId/khalti/initiate", startKhaltiPayment);

export default router;
