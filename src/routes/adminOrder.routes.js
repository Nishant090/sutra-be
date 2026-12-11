import { Router } from "express";

import { protect } from "../middleware/user.middleware.js";
import { authorize } from "../middleware/role.middleware.js";

import {
    getAllOrders,
    getOrderById,
    updateOrderStatus,
    markOrderRefunded,
} from "../controller/adminOrder.controller.js";

const router = Router();

// Every route here is for admins only
router.use(protect, authorize("admin"));

// All orders (with filters)
router.get("/", getAllOrders);

// One order
router.get("/:orderId", getOrderById);

// Move an order to its next status
router.patch("/:orderId/status", updateOrderStatus);

// Record that a cancelled, paid Khalti order was refunded
router.patch("/:orderId/refund", markOrderRefunded);

export default router;
