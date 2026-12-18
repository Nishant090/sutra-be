import { Router } from "express";
import { protect } from "../middleware/user.middleware.js";
import { authorize } from "../middleware/role.middleware.js";
import {
  getAllCustomers,
  verifyCustomer,
  unverifyCustomer,
  deleteCustomer,
} from "../controller/adminCustomer.controller.js";

const router = Router();

router.use(protect, authorize("admin"));

router.get("/", getAllCustomers);
router.patch("/:customerId/verify", verifyCustomer);
router.patch("/:customerId/unverify", unverifyCustomer);
router.delete("/:customerId", deleteCustomer);

export default router;
