import * as orderServices from "../services/order.service.js";
import { verifyWebhookSignature } from "../services/paybridge.service.js";

// PayBridgeNP calls this when a payment succeeds, fails or is cancelled.
// There is no login here, so the SIGNATURE is the only proof it is real.
export const paybridgeWebhook = async (req, res, next) => {

    try {

        const signature = req.get("X-PayBridgeNP-Signature");

        if (!verifyWebhookSignature(req.rawBody, signature)) {
            return res.status(400).json({
                success: false,
                message: "Invalid signature",
            });
        }

        await orderServices.handlePaybridgeWebhook(req.body);

        // Answer quickly with 200 so PayBridgeNP stops retrying
        return res.status(200).json({ received: true });

    } catch (error) {
        // A non-200 answer makes PayBridgeNP try again later
        next(error);
        
    }

};
