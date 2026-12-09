import { Router } from "express";
import {
  register,
  login,
  verifyEmail,
  resendVerification,
  getMe,
  refresh,
  logout
} from "../controller/user.controller.js";
import { protect } from "../middleware/user.middleware.js";
import { authorize } from "../middleware/role.middleware.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/verifyemail/:token", verifyEmail);
router.post("/resend-verification", resendVerification);
router.get("/getme",protect,authorize, getMe);
router.post("/refresh",  refresh);
router.post("/logout", logout);


export default router;
