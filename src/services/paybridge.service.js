import crypto from "node:crypto";

import { env } from "../config/env.config.js";
import { AppError } from "../utils/appError.js";

// PayBridgeNP lets customers pay with eSewa, Khalti or Fonepay
// through ONE checkout page. Docs: https://docs.paybridgenp.com

// Send one request to PayBridgeNP.
// The secret key stays on the server and is never sent to the browser.
const callPaybridge = async (method, path, body) => {

    if (!env.paybridgeApiKey) {
        throw new AppError("Online payment is not configured", 500);
    }

    let response;

    try {
        response = await fetch(`${env.paybridgeBaseUrl}${path}`, {
            method,
            headers: {
                Authorization: `Bearer ${env.paybridgeApiKey}`,
                "Content-Type": "application/json",
            },
            body: body ? JSON.stringify(body) : undefined,
        });
    } catch {
        throw new AppError(
            "Could not reach the payment service. Please try again.",
            502
        );
    }

    // PayBridgeNP answers with JSON even for errors
    const data = await response.json().catch(() => null);

    return { ok: response.ok, data };
};


// 1. Create a checkout session. Returns the page the customer must open.
export const createCheckoutSession = async ({ order, user }) => {

    const { ok, data } = await callPaybridge("POST", "/checkout", {
        // PayBridgeNP wants the amount in PAISA (1 NPR = 100 paisa)
        amount: Math.round(order.totalAmount * 100),
        currency: "NPR",

        // The customer comes back here after paying, cancelling or failing.
        // PayBridgeNP adds ?session_id=...&status=... to this address.
        returnUrl: `${env.clientUrl}/payment/paybridge/return`,

        description: `Sutra Order #${order._id
            .toString()
            .slice(-8)
            .toUpperCase()}`,

        // Comes back to us in webhooks, so we know which order was paid
        metadata: { orderId: order._id.toString() },

        customer: {
            name: order.shippingAddress.fullName,
            email: user.email,
            phone: order.shippingAddress.phone,
        },
    });

    if (!ok || !data?.id || !data?.checkout_url) {
        console.error("PayBridgeNP create session failed:", data);

        throw new AppError(
            "Could not start the payment. Please try again.",
            502
        );
    }
 

    return {
        sessionId: data.id,
        checkoutUrl: data.checkout_url,
    };
};


// 2. Ask PayBridgeNP what happened to a checkout session.
// The answer (never the browser's word) decides if an order is paid.
export const getCheckoutSession = async (sessionId) => {

    const { ok, data } = await callPaybridge(
        "GET",
        `/sessions/${encodeURIComponent(sessionId)}`
    );

    if (!ok || !data?.status) {
        console.error("PayBridgeNP get session failed:", data);

        throw new AppError(
            "Could not check the payment. Please try again.",
            502
        );
    }

    return data;
};


// 3. Get the full payment (amount, provider, status) behind a paid session
export const getPayment = async (paymentId) => {

    const { ok, data } = await callPaybridge(
        "GET",
        `/payments/${encodeURIComponent(paymentId)}`
    );

    if (!ok || !data?.status) {
        console.error("PayBridgeNP get payment failed:", data);

        throw new AppError(
            "Could not check the payment. Please try again.",
            502
        );
    }

    return data;
};


// 4. Close a checkout page so it can no longer be paid.
// onlyIfUntouched: only close it if the customer has not started paying,
// so we never cut off someone who is paying right now.
// Never throws for API refusals (they are normal, e.g. already paid).
export const expireCheckoutSession = async (
    sessionId,
    { onlyIfUntouched = false } = {}
) => {

    const query = onlyIfUntouched ? "?only_if_untouched=true" : "";

    await callPaybridge(
        "POST",
        `/checkout/${encodeURIComponent(sessionId)}/expire${query}`
    );
};


// 5. Check that a webhook really came from PayBridgeNP.
// The header looks like:  t=<unix seconds>,v1=<hmac hex>
// and v1 = HMAC-SHA256(secret, "<t>.<raw body>")
export const verifyWebhookSignature = (rawBody, signatureHeader) => {

    if (!env.paybridgeWebhookSecret || !rawBody || !signatureHeader) {
        return false;
    }

    const parts = {};

    for (const piece of signatureHeader.split(",")) {
        const index = piece.indexOf("=");

        if (index > 0) {
            parts[piece.slice(0, index).trim()] = piece.slice(index + 1).trim();
        }
    }

    const timestamp = Number(parts.t);
    const received = parts.v1;

    if (!timestamp || !received) {
        return false;
    }

    // Reject old deliveries (someone replaying a captured request)
    if (Math.abs(Date.now() / 1000 - timestamp) > 300) {
        return false;
    }

    const expected = crypto
        .createHmac("sha256", env.paybridgeWebhookSecret)
        .update(Buffer.concat([Buffer.from(`${timestamp}.`), rawBody]))
        .digest("hex");

    const expectedBuffer = Buffer.from(expected, "hex");
    const receivedBuffer = Buffer.from(received, "hex");

    // Compare in constant time so the answer can't be guessed by timing
    return (
        expectedBuffer.length === receivedBuffer.length &&
        crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
    );
};
