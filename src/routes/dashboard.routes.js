import { Router } from "express";

import { protect } from "../middleware/user.middleware.js";
import { authorize } from "../middleware/role.middleware.js";

import { getDashboard } from "../controller/dashboard.controller.js";

const router = Router();

// Admins only
router.use(protect, authorize("admin"));

router.get("/", getDashboard);

export default router;