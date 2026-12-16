import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import {env}  from "./src/config/env.config.js";
import apiRoutes from "./src/routes/index.js";
import { errorHandler } from "./src/middleware/errorHandler.js";

const app = express();

// We run behind Render's load balancer. This makes req.ip the visitor's
// address instead of the load balancer's.
app.set("trust proxy", 1);

// Safe default security headers (hides "X-Powered-By", stops sniffing, ...)
app.use(helmet());

const allowedOrigins = [
  "http://localhost:5173",
  "https://sutra-fe.vercel.app",
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
// Keep the raw body too: PayBridgeNP webhook signatures are checked against it
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(cookieParser());

// All API routes (see src/routes/index.js)
app.use("/api/v1", apiRoutes);

app.get("/health", (req, res) => {
  res.json({
    status: true,
    message: "Hellow there",
  });
});

app.use(errorHandler);

export default app;