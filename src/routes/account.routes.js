import { Router } from "express";

import { protect } from "../middleware/user.middleware.js";
import { passwordChangeLimiter } from "../middleware/rateLimit.middleware.js";

import {
    updateProfile,
    changePassword,
    getAddresses,
    addAddress,
    updateAddress,
    deleteAddress,
} from "../controller/account.controller.js";

const router = Router();

// Everything here is for the logged-in customer
router.use(protect);

router.patch("/profile", updateProfile);
router.patch("/password", passwordChangeLimiter, changePassword);

router.get("/addresses", getAddresses);
router.post("/addresses", addAddress);
router.patch("/addresses/:addressId", updateAddress);
router.delete("/addresses/:addressId", deleteAddress);

export default router;