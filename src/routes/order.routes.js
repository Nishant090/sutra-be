import { Router } from "express";

import { protect } from "../middleware/user.middleware.js";

import {
    createOrder,
    getMyOrders,
    getMyOrderById,
    startKhaltiPayment,
    verifyKhaltiPayment,
    cancelMyOrder,
    startPaybridgePayment,
    verifyPaybridgePayment,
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

// Verify an online payment (after the customer returns from PayBridgeNP)
router.post("/paybridge/verify", verifyPaybridgePayment);

// Get one of my orders
router.get("/:orderId", getMyOrderById);

// Start online payment (eSewa, Khalti, Fonepay) for one of my orders
router.post("/:orderId/paybridge/initiate", startPaybridgePayment);

// Start Khalti payment for one of my orders
router.post("/:orderId/khalti/initiate", startKhaltiPayment);

// Cancel one of my orders (only while it is still pending)
router.post("/:orderId/cancel", cancelMyOrder);

export default router;
