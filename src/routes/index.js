import { Router } from "express";

import authRoutes from "./user.routes.js";
import categoryRoutes from "./category.routes.js";
import productRoutes from "./product.routes.js";
import cartRoutes from "./cart.routes.js";
import orderRoutes from "./order.routes.js";
import adminOrderRoutes from "./adminOrder.routes.js";
import dashboardRoutes from "./dashboard.routes.js";
import reviewRoutes from "./review.routes.js";
import adminReviewRoutes from "./adminReview.routes.js";
import adminCustomerRoutes from "./adminCustomer.routes.js";
import accountRoutes from "./account.routes.js";
import webhookRoutes from "./webhook.routes.js";

const router = Router();



router.use("/auth", authRoutes);
router.use("/categories", categoryRoutes);
router.use("/products", productRoutes);
router.use("/cart", cartRoutes);
router.use("/orders", orderRoutes);
router.use("/admin/orders", adminOrderRoutes);
router.use("/admin/dashboard", dashboardRoutes);
router.use("/reviews", reviewRoutes);
router.use("/admin/reviews", adminReviewRoutes);
router.use("/admin/customers", adminCustomerRoutes);
router.use("/account", accountRoutes);
router.use("/webhooks", webhookRoutes);

export default router;