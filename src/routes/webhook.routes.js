import { Router } from "express";

import { paybridgeWebhook } from "../controller/webhook.controller.js";

const router = Router();

// No protect() here: PayBridgeNP is not a logged-in user.
// The controller checks the webhook signature instead.
router.post("/paybridge", paybridgeWebhook);

export default router;
