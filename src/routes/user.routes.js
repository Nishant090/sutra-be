import { Router } from "express";
import {
  register,
  login,
  verifyEmail,
  resendVerification,
  getMe,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
} from "../controller/user.controller.js";
import { protect } from "../middleware/user.middleware.js";
import { authorize } from "../middleware/role.middleware.js";
import {
  emailSendLimiter,
  loginLimiter,
} from "../middleware/rateLimit.middleware.js";

const router = Router();

router.post("/register", register);
router.post("/login", loginLimiter, login);
router.post("/verifyemail/:token", verifyEmail);
router.post("/resend-verification", emailSendLimiter, resendVerification);
router.post("/forgot-password", emailSendLimiter, forgotPassword);
router.post("/reset-password/:token", resetPassword);
router.get("/getme",protect, getMe);
router.post("/refresh",  refresh);
router.post("/logout", logout);


export default router;