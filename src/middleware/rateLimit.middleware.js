import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { AppError } from "../utils/appError.js";

// Why the limit is per EMAIL (plus IP) and not only per IP:
// the site sends API calls through Vercel, so the server may see Vercel's
// address instead of each customer's. A pure IP limit could then block
// every customer at once. An email-based limit is safe either way.
const emailKey = (req) => {
  const email = String(req.body?.email ?? "").trim().toLowerCase();

  return `${email}|${ipKeyGenerator(req.ip)}`;
};

const createLimiter = ({ windowMs, limit, message, skipSuccessfulRequests }) =>
  rateLimit({
    windowMs,
    limit,
    keyGenerator: emailKey,
    skipSuccessfulRequests,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    // Use our normal error format (see errorHandler.js)
    handler: (req, res, next) => next(new AppError(message, 429)),
  });

// Login: 10 FAILED attempts per email every 15 minutes.
// Successful logins are not counted.
export const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: "Too many login attempts. Please try again in 15 minutes.",
});

// Routes that send an email (forgot password, resend verification):
// 5 per email per hour, so nobody can use us to spam an inbox.
export const emailSendLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: false,
  message: "Too many requests. Please try again in an hour.",
});

// Change password (the customer is already logged in, so we count per ACCOUNT).
// 5 wrong "current password" tries per 15 minutes stops someone with a stolen
// session from guessing the real password.
export const passwordChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => String(req.user?._id ?? ipKeyGenerator(req.ip)),
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (req, res, next) =>
    next(new AppError("Too many attempts. Please try again in 15 minutes.", 429)),
});